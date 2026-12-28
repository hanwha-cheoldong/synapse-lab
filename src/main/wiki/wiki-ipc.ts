import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMainInvokeEvent } from 'electron'
import { ipcMain, shell } from 'electron'
import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { WIKI_DOCUMENT_MAX_BYTES } from '../../shared/wiki/wiki-home'
import type { WikiSettingsView } from '../../shared/wiki/wiki-settings'
import { showSingleFlightOpenDialog } from '../ipc/dialogs/single-flight-open-dialog'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import { isFullTrustWindowSender, windowOfSender } from '../window/app-window-registry'
import {
  connectedWikiRoot,
  readWikiEditDocument,
  writeWikiEditDocument
} from './wiki-document-editing'
import { wikiRootKey } from './wiki-document-identity'
import { WikiDraftStore } from './wiki-draft-store'
import { WikiFileChanges } from './wiki-file-changes'
import { readWikiSettingsView } from './wiki-folder-view'
import { readWikiHomeDocument, readWikiHomeView, resolveWikiRevealPath } from './wiki-home-view'
import { WikiSettingsStore } from './wiki-settings-store'

const IncludeChangeSchema = lazyZodSchema(() =>
  z.object({
    rootPath: z.string(),
    kind: z.enum(['folder', 'file']),
    path: z.string(),
    included: z.boolean()
  })
)

const ReadForEditSchema = lazyZodSchema(() =>
  z.object({ path: z.string(), knownVersion: z.string().optional() })
)
const WriteSchema = lazyZodSchema(() =>
  z.object({
    rootKey: z.string(),
    path: z.string(),
    content: z.string().max(WIKI_DOCUMENT_MAX_BYTES),
    expected: z.string().max(WIKI_DOCUMENT_MAX_BYTES).nullable()
  })
)
const DraftSchema = lazyZodSchema(() =>
  z.object({
    rootKey: z.string(),
    path: z.string(),
    base: z.string().max(WIKI_DOCUMENT_MAX_BYTES),
    content: z.string().max(WIKI_DOCUMENT_MAX_BYTES)
  })
)
const FileChangeSchema = lazyZodSchema(() =>
  z.discriminatedUnion('action', [
    z.object({ action: z.literal('rename'), path: z.string(), name: z.string() }),
    z.object({ action: z.literal('move'), path: z.string(), folder: z.string() }),
    z.object({ action: z.literal('delete'), path: z.string() })
  ])
)
const FileChangeApplySchema = lazyZodSchema(() =>
  z.object({
    planId: z.string(),
    updateLinks: z.boolean(),
    draft: z.enum(['save', 'discard']).optional()
  })
)
const DraftKeySchema = lazyZodSchema(() => z.object({ rootKey: z.string(), path: z.string() }))

export function registerWikiHandlers(ipc: Pick<typeof ipcMain, 'handle'> = ipcMain): void {
  const store = new WikiSettingsStore(join(getProfileUserDataPath(), 'wiki-settings.json'))
  const handleFromApp = (
    channel: string,
    run: (event: IpcMainInvokeEvent, input: unknown) => Promise<unknown>
  ): void => {
    ipc.handle(channel, async (event, input: unknown) => {
      if (!isFullTrustWindowSender(event.sender)) {
        throw new Error(`Unauthorized ${channel} sender`)
      }
      return run(event, input)
    })
  }
  const handle = (
    channel: string,
    run: (event: IpcMainInvokeEvent, input: unknown) => Promise<unknown>
  ): void => {
    handleFromApp(channel, async (event, input): Promise<WikiSettingsView> => {
      await run(event, input)
      return readWikiSettingsView(store)
    })
  }

  handle('wiki:read', async () => undefined)
  // The folder comes only from the native dialog, never from the page.
  handle('wiki:chooseFolder', async (event) => {
    const result = await showSingleFlightOpenDialog(
      { properties: ['openDirectory', 'createDirectory'] },
      windowOfSender(event.sender)?.window
    )
    const chosen = result.canceled ? undefined : result.filePaths[0]
    if (chosen) {
      await store.connect(await realpath(chosen))
    }
  })
  handle('wiki:disconnect', () => store.disconnect())
  handle('wiki:setIncluded', (_event, input) => store.setIncluded(IncludeChangeSchema.parse(input)))
  handle('wiki:resetSettings', () => store.reset())
  handleFromApp('wiki:readHome', () => readWikiHomeView(store))
  handleFromApp('wiki:readDocument', (_event, input) =>
    readWikiHomeDocument(store, z.string().parse(input))
  )
  const drafts = new WikiDraftStore(join(getProfileUserDataPath(), 'wiki-drafts.json'))
  handleFromApp('wiki:readForEdit', (_event, input) => {
    const { path, knownVersion } = ReadForEditSchema.parse(input)
    return readWikiEditDocument(store, path, knownVersion)
  })
  handleFromApp('wiki:writeDocument', (_event, input) =>
    writeWikiEditDocument(store, WriteSchema.parse(input))
  )
  handleFromApp('wiki:readDrafts', async () => {
    const root = await connectedWikiRoot(store)
    return root ? drafts.list(wikiRootKey(root)) : []
  })
  handleFromApp('wiki:saveDraft', (_event, input) =>
    drafts.save({ ...DraftSchema.parse(input), updatedAt: Date.now() })
  )
  handleFromApp('wiki:clearDraft', (_event, input) => drafts.clear(DraftKeySchema.parse(input)))
  const changes = new WikiFileChanges(store, drafts, (diskPath) => shell.trashItem(diskPath))
  handleFromApp('wiki:readBacklinks', (_event, input) => changes.backlinks(z.string().parse(input)))
  handleFromApp('wiki:planFileChange', (_event, input) =>
    changes.plan(FileChangeSchema.parse(input))
  )
  handleFromApp('wiki:applyFileChange', (_event, input) =>
    changes.apply(FileChangeApplySchema.parse(input))
  )
  handleFromApp('wiki:retryLinkUpdate', (_event, input) =>
    changes.retryLinks(z.string().parse(input))
  )
  // Takes no path: the page can only ask for the connected wiki folder.
  handleFromApp('wiki:reveal', async () => {
    const root = await resolveWikiRevealPath(store)
    return root !== null && (await shell.openPath(root)) === ''
  })
}
