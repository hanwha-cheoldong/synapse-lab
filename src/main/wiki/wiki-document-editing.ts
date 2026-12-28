import { readFile, stat } from 'node:fs/promises'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import {
  isValidNewWikiPath,
  type WikiEditDocument,
  type WikiWriteRequest,
  type WikiWriteResult
} from '../../shared/wiki/wiki-editing'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import { WIKI_DOCUMENT_MAX_BYTES } from '../../shared/wiki/wiki-home'
import { writeWikiDocument } from './wiki-document-files'
import { readWikiFolderStatus } from './wiki-folder-view'
import { isShownInWikiHome } from './wiki-home-view'
import { resolveWikiPath } from './wiki-path-resolution'
import type { WikiSettingsStore } from './wiki-settings-store'
import { decodeUtf8Exactly, wikiRootKey } from './wiki-document-identity'

const DOCUMENT_NAME = /\.(?:md|txt)$/i

export async function connectedWikiRoot(store: WikiSettingsStore): Promise<string | null> {
  const rootPath = (await store.read())?.rootPath
  return rootPath && (await readWikiFolderStatus(rootPath)) === 'ready' ? rootPath : null
}

export async function resolveDocument(root: string, path: string) {
  if (!DOCUMENT_NAME.test(path) || !isShownInWikiHome(path)) {
    return null
  }
  const resolved = await resolveWikiPath(root, path)
  // A link inside the wiki must not reach history or a file that is not a document.
  return DOCUMENT_NAME.test(resolved.realRelativePath) &&
    isShownInWikiHome(resolved.realRelativePath)
    ? resolved
    : null
}

export async function readWikiEditDocument(
  store: WikiSettingsStore,
  path: string,
  knownVersion?: string
): Promise<WikiEditDocument> {
  const root = await connectedWikiRoot(store)
  if (!root) {
    return { ok: false, reason: 'disconnected' }
  }
  try {
    const resolved = await resolveDocument(root, path)
    if (!resolved?.exists) {
      return { ok: false, reason: 'not-found' }
    }
    const info = await stat(resolved.diskPath)
    if (!info.isFile()) {
      return { ok: false, reason: 'not-found' }
    }
    const version = `${info.mtimeMs}:${info.size}`
    if (version === knownVersion) {
      return { ok: true, unchanged: true }
    }
    if (info.size > WIKI_DOCUMENT_MAX_BYTES) {
      return { ok: false, reason: 'too-large' }
    }
    const content = decodeUtf8Exactly(await readFile(resolved.diskPath))
    if (content === null) {
      return { ok: false, reason: 'not-utf8' }
    }
    const format = /\.md$/i.test(path) ? 'markdown' : 'text'
    return { ok: true, rootKey: wikiRootKey(root), path, format, content, version }
  } catch (error) {
    const missing =
      error instanceof WikiFileError || ['ENOENT', 'ENOTDIR'].includes(errnoCodeOrUnknown(error))
    return { ok: false, reason: missing ? 'not-found' : 'unreadable' }
  }
}

export async function writeWikiEditDocument(
  store: WikiSettingsStore,
  { rootKey, path, content, expected }: WikiWriteRequest
): Promise<WikiWriteResult> {
  const root = await connectedWikiRoot(store)
  if (!root || wikiRootKey(root) !== rootKey) {
    return { ok: false, reason: 'disconnected' }
  }
  if (Buffer.byteLength(content, 'utf-8') > WIKI_DOCUMENT_MAX_BYTES) {
    return { ok: false, reason: 'too-large' }
  }
  try {
    if (expected === null && !isValidNewWikiPath(path)) {
      return { ok: false, reason: 'invalid' }
    }
    if (!(await resolveDocument(root, path))) {
      return { ok: false, reason: 'invalid' }
    }
    await writeWikiDocument(root, path, content, expected)
    return { ok: true }
  } catch (error) {
    if (error instanceof WikiFileError) {
      if (error.code === 'changed-externally') {
        return { ok: false, reason: expected === null ? 'exists' : 'changed' }
      }
      return { ok: false, reason: 'invalid' }
    }
    console.error('[wiki] save failed', errnoCodeOrUnknown(error))
    return { ok: false, reason: 'failed' }
  }
}
