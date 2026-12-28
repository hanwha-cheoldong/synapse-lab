import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMainInvokeEvent } from 'electron'
import { ipcMain } from 'electron'
import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import type { WikiSettingsView } from '../../shared/wiki/wiki-settings'
import { showSingleFlightOpenDialog } from '../ipc/dialogs/single-flight-open-dialog'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import { isFullTrustWindowSender, windowOfSender } from '../window/app-window-registry'
import { readWikiSettingsView } from './wiki-folder-view'
import { WikiSettingsStore } from './wiki-settings-store'

const IncludeChangeSchema = lazyZodSchema(() =>
  z.object({
    rootPath: z.string(),
    kind: z.enum(['folder', 'file']),
    path: z.string(),
    included: z.boolean()
  })
)

export function registerWikiHandlers(ipc: Pick<typeof ipcMain, 'handle'> = ipcMain): void {
  const store = new WikiSettingsStore(join(getProfileUserDataPath(), 'wiki-settings.json'))
  const handle = (
    channel: string,
    run: (event: IpcMainInvokeEvent, input: unknown) => Promise<unknown>
  ): void => {
    ipc.handle(channel, async (event, input: unknown): Promise<WikiSettingsView> => {
      if (!isFullTrustWindowSender(event.sender)) {
        throw new Error(`Unauthorized ${channel} sender`)
      }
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
}
