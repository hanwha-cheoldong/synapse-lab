import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { renameFileWithWindowsRetryAsync } from '../../shared/file-write/windows-retry-file-operations'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import {
  WIKI_TEMP_PREFIX,
  WIKI_TEMP_SUFFIX,
  isWikiTempFile,
  wikiSearchCopy
} from '../../shared/wiki/wiki-path-rules'
import { syncDirectory, writeTempFileDurable } from '../filesystem/durable-file-write'
import { isHardLinkUnsupported } from '../filesystem/hard-link-unsupported-error'
import { linkWithoutReplacing } from '../filesystem/link-without-replacing'
import { resolveWikiPath } from './wiki-path-resolution'

export async function readWikiDocument(root: string, path: string): Promise<string> {
  const { diskPath, exists } = await resolveWikiPath(root, path)
  if (!exists) {
    throw new WikiFileError('not-found', path)
  }
  return readFile(diskPath, 'utf-8')
}

/** NFC paths of the documents really stored under the root; links are not followed. */
export async function listWikiDocuments(root: string): Promise<string[]> {
  const found = new Set<string>()
  const visit = async (directory: string, prefix: string): Promise<void> => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = `${prefix}${wikiSearchCopy(entry.name)}`
      if (entry.isDirectory()) {
        await visit(join(directory, entry.name), `${path}/`)
      } else if (entry.isFile() && /\.(?:md|txt)$/i.test(path) && !isWikiTempFile(entry.name)) {
        found.add(path)
      }
    }
  }
  await visit(root, '')
  return [...found].sort()
}

// One save per file at a time, so two saves cannot both pass the unchanged check.
const saves = new Map<string, Promise<void>>()

async function oneAtATime(path: string, save: () => Promise<void>): Promise<void> {
  const result = (saves.get(path) ?? Promise.resolve()).then(save, save)
  saves.set(path, result)
  try {
    await result
  } finally {
    if (saves.get(path) === result) {
      saves.delete(path)
    }
  }
}

/** `expected` is the content the caller last read, or null for a file that must not exist yet. */
export async function writeWikiDocument(
  root: string,
  path: string,
  contents: string,
  expected: string | null
): Promise<void> {
  const { diskPath } = await resolveWikiPath(root, path)
  await oneAtATime(diskPath, () => publish(root, path, contents, expected))
}

async function publish(
  root: string,
  path: string,
  contents: string,
  expected: string | null
): Promise<void> {
  const { diskPath, exists } = await resolveWikiPath(root, path)
  const changed = new WikiFileError('changed-externally', path)
  if (exists !== (expected !== null)) {
    throw changed
  }
  const directory = dirname(diskPath)
  await mkdir(directory, { recursive: true })
  const tempPath = join(directory, `${WIKI_TEMP_PREFIX}${randomUUID()}${WIKI_TEMP_SUFFIX}`)
  try {
    const mode = exists ? (await stat(diskPath)).mode & 0o777 : undefined
    await writeTempFileDurable(tempPath, contents, mode)
    const published =
      expected === null
        ? await publishNewFile(tempPath, diskPath)
        : // Another process can still save between this check and the rename.
          await renameFileWithWindowsRetryAsync(tempPath, diskPath, () =>
            fileHolds(diskPath, expected)
          )
    if (!published) {
      throw changed
    }
    await syncDirectory(directory)
  } finally {
    await rm(tempPath, { force: true })
  }
}

async function fileHolds(path: string, expected: string): Promise<boolean> {
  try {
    return (await readFile(path)).equals(Buffer.from(expected, 'utf-8'))
  } catch (error) {
    if (isDefinitiveAbsence(error)) {
      return false
    }
    throw error
  }
}

async function publishNewFile(tempPath: string, target: string): Promise<boolean> {
  try {
    return await linkWithoutReplacing(tempPath, target)
  } catch (error) {
    if (!isHardLinkUnsupported(error)) {
      throw error
    }
  }
  // exFAT and some shares have no hard links: check, then rename.
  try {
    await lstat(target)
    return false
  } catch (error) {
    if (!isDefinitiveAbsence(error)) {
      throw error
    }
  }
  await rename(tempPath, target)
  return true
}
