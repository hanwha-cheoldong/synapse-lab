import { normalizeWikiPath, wikiSearchCopy } from './wiki-path-rules'

const WEB_ADDRESS = /^(?:https?:\/\/|mailto:)/i

/** 'external' and 'anchor' name no local file; a null path cannot be confirmed as a wiki file. */
export type WikiLinkTarget = 'external' | 'anchor' | { path: string | null }

export function resolveWikiLinkTarget(documentPath: string, address: string): WikiLinkTarget {
  const value = address.trim().replace(/^<(.*)>$/, '$1')
  if (WEB_ADDRESS.test(value)) {
    return 'external'
  }
  if (value.startsWith('#')) {
    return 'anchor'
  }
  let decoded: string
  try {
    decoded = decodeURIComponent(value.split('#')[0]).replaceAll('\\', '/')
  } catch {
    return { path: null }
  }
  // Schemes (file:, C:) and absolute paths are never confirmed.
  if (!decoded || decoded.startsWith('/') || decoded.startsWith('~') || /^[^/]*:/.test(decoded)) {
    return { path: null }
  }
  const segments = documentPath.split('/').slice(0, -1)
  for (const segment of wikiSearchCopy(decoded).split('/')) {
    if (segment === '..') {
      if (segments.pop() === undefined) {
        return { path: null }
      }
    } else if (segment !== '.' && segment !== '') {
      segments.push(segment)
    }
  }
  return { path: normalizeWikiPath(segments.join('/')) }
}
