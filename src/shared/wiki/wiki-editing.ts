import { diffArrays } from 'diff'
import { detectDominantEol, restoreEol, toLf } from '../editor/saving/editor-line-endings'
import { normalizeWikiPath } from './wiki-path-rules'

export type WikiEditDocument =
  | {
      ok: true
      rootKey: string
      path: string
      format: 'markdown' | 'text'
      /** Exactly what is on disk, byte order mark included. */
      content: string
      version: string
    }
  | { ok: true; unchanged: true }
  | { ok: false; reason: 'not-found' | 'too-large' | 'unreadable' | 'disconnected' | 'not-utf8' }

export type WikiWriteRequest = {
  rootKey: string
  path: string
  content: string
  /** What the caller last read; null for a document that must not exist yet. */
  expected: string | null
}

export type WikiWriteResult =
  | { ok: true }
  | {
      ok: false
      reason: 'changed' | 'exists' | 'invalid' | 'too-large' | 'disconnected' | 'failed'
    }

export type WikiDraft = {
  rootKey: string
  path: string
  base: string
  content: string
  updatedAt: number
}

export const WIKI_NEW_DOCUMENT_FOLDERS = ['notes', 'plans', 'records', 'sources'] as const

const RESERVED_NAME = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i

/** A name one folder entry can have on macOS, Linux and Windows. */
export function isValidWikiFileName(name: string): boolean {
  return (
    name !== '' &&
    name === name.trim() &&
    !name.startsWith('.') &&
    !name.endsWith('.') &&
    // oxlint-disable-next-line no-control-regex -- control characters are not allowed in file names
    !/[<>:"/\\|?*\u0000-\u001f]/.test(name) &&
    !RESERVED_NAME.test(name) &&
    new TextEncoder().encode(name).length <= 200
  )
}

export function isValidNewWikiPath(path: string): boolean {
  const normalized = normalizeWikiPath(path)
  return (
    normalized !== null &&
    /\.md$/i.test(normalized) &&
    normalized.split('/').every(isValidWikiFileName)
  )
}

function lines(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? []
}

/** True when saving would touch more than one place, or replace more than one existing line. */
export function changesNeedPreview(before: string, after: string): boolean {
  const changes = diffArrays(lines(before), lines(after), { timeout: 500 })
  if (!changes) {
    return true
  }
  let places = 0
  let removed = 0
  let inChange = false
  for (const change of changes) {
    const changed = Boolean(change.added || change.removed)
    if (changed && !inChange) {
      places += 1
    }
    inChange = changed
    removed += change.removed ? change.count : 0
  }
  return places > 1 || removed > 1
}

/**
 * The source editor normalizes line endings. Give untouched lines of `original` their own
 * endings back, so only edited lines differ on disk.
 */
export function restoreLineEndings(original: string, edited: string): string {
  const eol = detectDominantEol(original)
  const uniform = restoreEol(toLf(original), eol) === original
  if (uniform) {
    return restoreEol(toLf(edited), eol)
  }
  const originalLines = lines(original)
  const editedLines = lines(toLf(edited))
  const changes = diffArrays(originalLines.map(toLf), editedLines, { timeout: 500 })
  if (!changes) {
    return restoreEol(toLf(edited), eol)
  }
  let originalIndex = 0
  let result = ''
  for (const change of changes) {
    if (change.removed) {
      originalIndex += change.count
    } else if (change.added) {
      result += restoreEol(change.value.join(''), eol)
    } else {
      result += originalLines.slice(originalIndex, originalIndex + change.count).join('')
      originalIndex += change.count
    }
  }
  return result
}
