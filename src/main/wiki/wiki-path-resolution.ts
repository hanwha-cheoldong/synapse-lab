import { lstat, readdir, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import { normalizeWikiPath, wikiSearchCopy } from '../../shared/wiki/wiki-path-rules'

export type ResolvedWikiPath = {
  /** Where the file really is, links followed. */
  diskPath: string
  /** NFC wiki-relative form of `diskPath`. */
  realRelativePath: string
  exists: boolean
}

/** Finds `name` as written in any Unicode form; never by ignoring case. */
async function diskName(directory: string, name: string): Promise<string | null> {
  const matches = (await readdir(directory)).filter((entry) => wikiSearchCopy(entry) === name)
  return matches.includes(name) ? name : (matches.sort()[0] ?? null)
}

function isBelow(root: string, path: string): boolean {
  const rest = relative(root, path)
  return rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest)
}

/** Hard links are not detected: they are outside the wiki's guarantee. */
export async function resolveWikiPath(root: string, path: string): Promise<ResolvedWikiPath> {
  const logical = normalizeWikiPath(path)
  if (!logical) {
    throw new WikiFileError('invalid-path', path)
  }
  const realRoot = await realpath(root)
  let diskPath = realRoot
  let exists = true
  for (const segment of logical.split('/')) {
    const name: string | null = exists ? await diskName(diskPath, segment) : null
    exists = name !== null
    diskPath = join(diskPath, name ?? segment)
    if (exists && (await lstat(diskPath)).isSymbolicLink()) {
      try {
        diskPath = await realpath(diskPath)
      } catch (error) {
        // A dangling link may point anywhere, so it is never written through.
        throw isDefinitiveAbsence(error) ? new WikiFileError('outside-wiki', logical) : error
      }
      if (!isBelow(realRoot, diskPath)) {
        throw new WikiFileError('outside-wiki', logical)
      }
    }
  }
  const realRelativePath = wikiSearchCopy(relative(realRoot, diskPath).split(sep).join('/'))
  return { diskPath, realRelativePath, exists }
}
