import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, relative, sep } from 'node:path'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import { parseWikiDocument } from '../../shared/wiki/wiki-document-frontmatter'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import {
  WIKI_DOCUMENT_MAX_BYTES,
  WIKI_INFO_FIELDS,
  type WikiDocumentView,
  type WikiHomeDocument,
  type WikiHomeView,
  type WikiInfoField
} from '../../shared/wiki/wiki-home'
import { isWikiHistoryPath, isWikiPathSendable } from '../../shared/wiki/wiki-path-rules'
import { listWikiDocuments } from './wiki-document-files'
import { decodeUtf8Exactly, wikiRootKey } from './wiki-document-identity'
import { readWikiFolderStatus } from './wiki-folder-view'
import { resolveWikiPath } from './wiki-path-resolution'
import type { WikiSettingsStore } from './wiki-settings-store'

const MAX_ENTRIES = 20_000
const STAT_BATCH = 64

/** Change history and dot entries (.git, .obsidian) are not wiki documents. */
export function isShownInWikiHome(path: string): boolean {
  return !isWikiHistoryPath(path) && !path.split('/').some((segment) => segment.startsWith('.'))
}

function homeLabel(rootPath: string): string {
  const rest = relative(homedir(), rootPath)
  const inside = rest !== '' && rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest)
  return inside ? `~${sep}${rest}` : rootPath
}

async function modifiedTimes(root: string, paths: string[]): Promise<WikiHomeDocument[]> {
  const documents: WikiHomeDocument[] = []
  for (let start = 0; start < paths.length; start += STAT_BATCH) {
    const batch = paths.slice(start, start + STAT_BATCH).map(async (path) => {
      try {
        const { diskPath } = await resolveWikiPath(root, path)
        return { path, modifiedAt: (await stat(diskPath)).mtimeMs }
      } catch {
        return { path, modifiedAt: 0 }
      }
    })
    documents.push(...(await Promise.all(batch)))
  }
  return documents
}

export async function readWikiHomeView(store: WikiSettingsStore): Promise<WikiHomeView> {
  const settings = await store.read()
  const view: WikiHomeView = {
    status: 'settings-unreadable',
    rootLabel: null,
    rootKey: null,
    folders: [],
    documents: [],
    truncated: false
  }
  if (!settings) {
    return view
  }
  const { rootPath } = settings
  view.status = rootPath ? await readWikiFolderStatus(rootPath) : 'unset'
  view.rootLabel = rootPath ? homeLabel(rootPath) : null
  if (!rootPath || view.status !== 'ready') {
    return view
  }
  view.rootKey = wikiRootKey(rootPath)
  try {
    const paths = await listWikiDocuments(rootPath, {
      maxEntries: MAX_ENTRIES,
      onFolder: (path) => {
        if (isShownInWikiHome(path)) {
          view.folders.push(path)
        }
      },
      onUnreadableFolder: () => {},
      onTruncated: () => {
        view.truncated = true
      }
    })
    view.folders.sort()
    view.documents = await modifiedTimes(rootPath, paths.filter(isShownInWikiHome))
  } catch {
    view.status = await readWikiFolderStatus(rootPath)
    view.status = view.status === 'ready' ? 'unavailable' : view.status
  }
  return view
}

function infoValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    const items = value.map(infoValue).filter((item) => item !== null)
    return items.length > 0 ? items.join(', ') : null
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10)
  }
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).trim() || null
    : null
}

function infoFields(
  fields: Record<string, unknown> | null
): Partial<Record<WikiInfoField, string>> {
  const found: Partial<Record<WikiInfoField, string>> = {}
  for (const key of WIKI_INFO_FIELDS) {
    const value = infoValue(fields?.[key])
    if (value !== null) {
      found[key] = value
    }
  }
  return found
}

/** `path` is wiki-relative; the page never names a folder or an absolute path. */
export async function readWikiHomeDocument(
  store: WikiSettingsStore,
  path: string
): Promise<WikiDocumentView> {
  const settings = await store.read()
  const rootPath = settings?.rootPath
  if (!settings || !rootPath || (await readWikiFolderStatus(rootPath)) !== 'ready') {
    return { ok: false, path, reason: 'disconnected' }
  }
  if (!/\.(?:md|txt)$/i.test(path) || !isShownInWikiHome(path)) {
    return { ok: false, path, reason: 'not-found' }
  }
  try {
    const resolved = await resolveWikiPath(rootPath, path)
    if (!resolved.exists || !/\.(?:md|txt)$/i.test(resolved.realRelativePath)) {
      return { ok: false, path, reason: 'not-found' }
    }
    const info = await stat(resolved.diskPath)
    if (!info.isFile()) {
      return { ok: false, path, reason: 'not-found' }
    }
    if (info.size > WIKI_DOCUMENT_MAX_BYTES) {
      return { ok: false, path, reason: 'too-large' }
    }
    const bytes = await readFile(resolved.diskPath)
    const content = bytes.toString('utf-8')
    const format = /\.md$/i.test(path) ? 'markdown' : 'text'
    const parts =
      format === 'markdown'
        ? parseWikiDocument(content)
        : { frontMatter: '', body: content, fields: null }
    return {
      ok: true,
      path,
      format,
      body: parts.body,
      frontMatter: parts.frontMatter,
      frontMatterUnreadable: parts.frontMatter !== '' && parts.fields === null,
      fields: infoFields(parts.fields),
      includedForAi:
        isWikiPathSendable(path, settings) &&
        isWikiPathSendable(resolved.realRelativePath, settings),
      modifiedAt: info.mtimeMs,
      notUtf8: decodeUtf8Exactly(bytes) === null
    }
  } catch (error) {
    const missing =
      error instanceof WikiFileError || ['ENOENT', 'ENOTDIR'].includes(errnoCodeOrUnknown(error))
    return { ok: false, path, reason: missing ? 'not-found' : 'unreadable' }
  }
}

/** The wiki folder to show in the file manager, only while it is connected. */
export async function resolveWikiRevealPath(store: WikiSettingsStore): Promise<string | null> {
  const rootPath = (await store.read())?.rootPath
  return rootPath && (await readWikiFolderStatus(rootPath)) === 'ready' ? rootPath : null
}
