import { readdir, realpath } from 'node:fs/promises'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import type {
  WikiFolderStatus,
  WikiSettingsView,
  WikiSkippedEntry
} from '../../shared/wiki/wiki-settings'
import { listWikiDocuments } from './wiki-document-files'
import { readWikiDocumentForSending } from './wiki-outbound-document'
import { resolveWikiPath } from './wiki-path-resolution'
import type { WikiSettingsStore } from './wiki-settings-store'

const MAX_ENTRIES = 20_000
const MAX_SKIPPED = 100

function statusOfError(error: unknown): WikiFolderStatus {
  const code = errnoCodeOrUnknown(error)
  if (code === 'ENOENT') {
    return 'missing'
  }
  if (code === 'ENOTDIR') {
    return 'not-directory'
  }
  return code === 'EACCES' || code === 'EPERM' ? 'no-permission' : 'unavailable'
}

/** 'ready' only while the saved path is still the same real folder and can be read. */
export async function readWikiFolderStatus(rootPath: string): Promise<WikiFolderStatus> {
  try {
    if ((await realpath(rootPath)) !== rootPath) {
      return 'moved'
    }
    await readdir(rootPath)
    return 'ready'
  } catch (error) {
    return statusOfError(error)
  }
}

async function linkReason(root: string, path: string): Promise<WikiSkippedEntry['reason']> {
  try {
    await resolveWikiPath(root, path)
    return 'link'
  } catch (error) {
    return error instanceof WikiFileError && error.code === 'outside-wiki'
      ? 'link-outside'
      : 'unreadable'
  }
}

export async function readWikiSettingsView(store: WikiSettingsStore): Promise<WikiSettingsView> {
  const settings = await store.read()
  const view: WikiSettingsView = {
    status: 'settings-unreadable',
    rootPath: null,
    selection: { folders: [], files: [] },
    folders: [],
    files: [],
    skipped: [],
    truncated: false
  }
  if (!settings) {
    return view
  }
  const { rootPath, folders, files } = settings
  view.rootPath = rootPath
  view.selection = { folders, files }
  view.status = rootPath ? await readWikiFolderStatus(rootPath) : 'unset'
  if (!rootPath || view.status !== 'ready') {
    return view
  }
  const links: string[] = []
  const unreadable: string[] = []
  try {
    view.files = await listWikiDocuments(rootPath, {
      maxEntries: MAX_ENTRIES,
      onFolder: (path) => view.folders.push(path),
      onLink: (path) => links.push(path),
      onUnreadableFolder: (path) => unreadable.push(path),
      onTruncated: () => {
        view.truncated = true
      }
    })
  } catch (error) {
    view.status = statusOfError(error)
    return view
  }
  view.folders.sort()
  view.skipped = unreadable
    .slice(0, MAX_SKIPPED)
    .map((path) => ({ path, reason: 'unreadable' as const }))
  for (const path of links.slice(0, MAX_SKIPPED - view.skipped.length)) {
    view.skipped.push({ path, reason: await linkReason(rootPath, path) })
  }
  return view
}

/** What every wiki AI feature sends: the saved choices applied now, or nothing. */
export async function readStoredWikiDocumentForSending(
  store: WikiSettingsStore,
  path: string
): Promise<{ path: string; content: string } | null> {
  const settings = await store.read()
  if (!settings?.rootPath || (await readWikiFolderStatus(settings.rootPath)) !== 'ready') {
    return null
  }
  return readWikiDocumentForSending(settings.rootPath, path, settings)
}
