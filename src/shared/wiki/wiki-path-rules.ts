/** Paths here are wiki-root relative, `/`-separated and NFC. Disk names are never rewritten. */

export const WIKI_HISTORY_FOLDER = 'history'
export const WIKI_TEMP_PREFIX = '.wiki-'
export const WIKI_TEMP_SUFFIX = '.tmp'

export type WikiSendSelection = {
  folders: readonly string[]
  files: readonly string[]
}

/** The copy search and matching use; file contents and names on disk stay as written. */
export function wikiSearchCopy(text: string): string {
  return text.normalize('NFC')
}

/** null for anything that is not a plain path below the root. */
export function normalizeWikiPath(path: string): string | null {
  const segments = wikiSearchCopy(path).replaceAll('\\', '/').split('/')
  if (segments.at(-1) === '') {
    segments.pop()
  }
  const plain = segments.every(
    (segment) => segment !== '' && segment !== '.' && segment !== '..' && !segment.includes('\0')
  )
  return segments.length > 0 && plain && !/^[a-z]:$/i.test(segments[0]) ? segments.join('/') : null
}

export function isWikiTempFile(name: string): boolean {
  return name.startsWith(WIKI_TEMP_PREFIX) && name.endsWith(WIKI_TEMP_SUFFIX)
}

/** Case-insensitive: `History/` is the same folder on macOS and Windows disks. */
export function isWikiHistoryPath(path: string): boolean {
  return path.split('/')[0].toLowerCase() === WIKI_HISTORY_FOLDER
}

/** The one rule for what may leave for an external AI. Anything not selected is excluded. */
export function isWikiPathSendable(path: string, selection: WikiSendSelection): boolean {
  const target = normalizeWikiPath(path)
  if (!target || isWikiHistoryPath(target) || isWikiTempFile(target.split('/').at(-1) ?? '')) {
    return false
  }
  return (
    selection.files.some((file) => normalizeWikiPath(file) === target) ||
    selection.folders.some((folder) => {
      const root = normalizeWikiPath(folder)
      return root !== null && target.startsWith(`${root}/`)
    })
  )
}
