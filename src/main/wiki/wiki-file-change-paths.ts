import { lstat, mkdir, rename, unlink } from 'node:fs/promises'
import { dirname, extname } from 'node:path'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { isValidWikiFileName } from '../../shared/wiki/wiki-editing'
import type { WikiFileChangeRequest } from '../../shared/wiki/wiki-file-change'
import { normalizeWikiPath } from '../../shared/wiki/wiki-path-rules'
import { WIKI_STANDARD_FOLDERS } from '../../shared/wiki/wiki-settings'
import { isHardLinkUnsupported } from '../filesystem/hard-link-unsupported-error'
import { linkWithoutReplacing } from '../filesystem/link-without-replacing'
import { resolveDocument } from './wiki-document-editing'
import { listWikiDocuments } from './wiki-document-files'
import { isShownInWikiHome } from './wiki-home-view'

/** The stored path of a document that is not reached through a shortcut, or null. */
export async function ownDocument(root: string, path: string): Promise<string | null> {
  const resolved = await resolveDocument(root, path)
  return resolved?.exists && resolved.realRelativePath === path ? resolved.diskPath : null
}

async function entryAt(path: string): Promise<{ ino: number; dev: number } | null> {
  try {
    return await lstat(path)
  } catch (error) {
    if (isDefinitiveAbsence(error)) {
      return null
    }
    throw error
  }
}

/** A free destination, or the same file under another spelling (case only). */
export async function destination(
  root: string,
  from: string,
  to: string
): Promise<{ diskPath: string; sameFile: boolean } | 'exists' | 'invalid'> {
  const resolved = await resolveDocument(root, to)
  // A shortcut folder on the way would put the file somewhere else.
  if (!resolved || resolved.realRelativePath !== to) {
    return 'invalid'
  }
  const target = await entryAt(resolved.diskPath)
  if (!target) {
    return { diskPath: resolved.diskPath, sameFile: false }
  }
  const source = await ownDocument(root, from)
  const current = source ? await entryAt(source) : null
  const sameFile =
    from.toLowerCase() === to.toLowerCase() &&
    current?.ino === target.ino &&
    current.dev === target.dev
  return sameFile ? { diskPath: resolved.diskPath, sameFile } : 'exists'
}

/** Never replaces a file. */
export async function moveFile(from: string, to: string, sameFile: boolean): Promise<boolean> {
  if (sameFile) {
    await rename(from, to)
    return true
  }
  await mkdir(dirname(to), { recursive: true })
  try {
    if (!(await linkWithoutReplacing(from, to))) {
      return false
    }
  } catch (error) {
    if (!isHardLinkUnsupported(error)) {
      throw error
    }
    // exFAT and some shares have no hard links: check, then rename.
    if (await entryAt(to)) {
      return false
    }
    await rename(from, to)
    return true
  }
  try {
    await unlink(from)
  } catch (error) {
    // Windows refuses while another app holds the file; do not leave two copies.
    await unlink(to)
    throw error
  }
  return true
}

export async function targetPath(
  root: string,
  request: Extract<WikiFileChangeRequest, { action: 'rename' | 'move' }>
): Promise<string | null> {
  const slash = request.path.lastIndexOf('/')
  const fileName = request.path.slice(slash + 1)
  if (request.action === 'rename') {
    const extension = extname(fileName)
    const stem = request.name.toLowerCase().endsWith(extension.toLowerCase())
      ? request.name.slice(0, -extension.length)
      : request.name
    return isValidWikiFileName(stem)
      ? normalizeWikiPath(`${request.path.slice(0, slash + 1)}${stem}${extension}`)
      : null
  }
  if (request.folder === '') {
    return fileName
  }
  const folders: string[] = []
  await listWikiDocuments(root, {
    onFolder: (path) => folders.push(path),
    onUnreadableFolder: () => {}
  })
  const shown = folders.filter(isShownInWikiHome)
  // A standard folder that exists in another case is that folder.
  const folder =
    shown.find((path) => path === request.folder) ??
    (WIKI_STANDARD_FOLDERS.some((standard) => standard === request.folder)
      ? (shown.find((path) => path.toLowerCase() === request.folder) ?? request.folder)
      : null)
  return folder === null ? null : `${folder}/${fileName}`
}
