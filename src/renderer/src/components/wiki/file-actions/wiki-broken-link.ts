import { resolveWikiLinkTarget } from '../../../../../shared/wiki/wiki-link-target'
import { isWikiHistoryPath, wikiSearchCopy } from '../../../../../shared/wiki/wiki-path-rules'

/**
 * True for a link to a wiki document that is not there, or out of the wiki. Attachments,
 * folders and history are not judged, and neither is anything in a partial list.
 */
export function isBrokenWikiLink(
  documentPath: string,
  href: string,
  documentPaths: ReadonlySet<string>,
  listIsPartial: boolean
): boolean {
  if (href === '') {
    return true
  }
  const target = resolveWikiLinkTarget(documentPath, href)
  if (typeof target === 'string') {
    return false
  }
  if (target.path === null) {
    return true
  }
  const path = wikiSearchCopy(target.path)
  const hidden = isWikiHistoryPath(path) || path.split('/').some((part) => part.startsWith('.'))
  return !listIsPartial && !hidden && /\.(?:md|txt)$/i.test(path) && !documentPaths.has(path)
}
