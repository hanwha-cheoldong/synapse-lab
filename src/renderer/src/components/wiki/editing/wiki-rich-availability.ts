import { translate } from '@/i18n/i18n'
import { canRenderMarkdownAtSize } from '../../editor/markdown/render-mode/markdown-rich-size-limit'
import { getMarkdownRichModeUnsupportedReason } from '../../editor/markdown/render-mode/markdown-rich-mode'

/** Why this document cannot be edited as rich text, or null when it can. */
export function wikiRichBlockedReason(content: string, format: 'markdown' | 'text'): string | null {
  if (format === 'text') {
    return translate('wiki.edit.blocked.text', 'Rich editing is off for .txt files.')
  }
  if (!canRenderMarkdownAtSize(content, false)) {
    return translate('wiki.edit.blocked.size', 'Rich editing is off for documents over 600 KB.')
  }
  const reason = getMarkdownRichModeUnsupportedReason(content)
  if (reason === null) {
    return null
  }
  if (reason === 'footnotes') {
    return translate(
      'wiki.edit.blocked.footnotes',
      'Rich editing is off because this document has footnotes. Use source editing.'
    )
  }
  if (reason === 'reference-links') {
    return translate(
      'wiki.edit.blocked.referenceLinks',
      'Rich editing is off because this document has reference-style links. Use source editing.'
    )
  }
  return translate(
    'wiki.edit.blocked.html',
    'Rich editing is off because it cannot keep the HTML in this document. Use source editing.'
  )
}
