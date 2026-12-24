import type { Nodes } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { stringify } from 'yaml'
import { extractFrontMatter } from '../markdown/markdown-front-matter'
import { parseWikiDocument } from './wiki-document-frontmatter'
import { resolveWikiLinkTarget } from './wiki-link-target'

/** Replaces the whole link: its visible text is usually the hidden document's title. */
export const WIKI_HIDDEN_LINK = '[비공개 링크]'

type Context = { documentPath: string; isIncluded: (path: string) => boolean }
type Cut = { start: number; end: number; text: string }

const HTML_TAG = /<([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi
const HTML_ADDRESS =
  /(?<![\w-])(href|src|srcset|poster|data|cite|action|background)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi
const WIKI_LINK = /!?\[\[([^[\]\n]+?)\]\]/g
const INLINE_LINK = /!?\[([^\]\n]*)\]\(\s*(<[^>\n]*>|[^)\s]*)[^)\n]*\)/g
const REFERENCE_KEY = /^(?:related|replaces|links|source|origin|original|imported.?from)/i
const WEB_URL = /https?:\/\/\S+/gi

function mayKeep(address: string, context: Context): boolean {
  const target = resolveWikiLinkTarget(context.documentPath, address)
  return typeof target === 'string' || (target.path !== null && context.isIncluded(target.path))
}

function walk(node: Nodes, visit: (node: Nodes) => void): void {
  visit(node)
  if ('children' in node) {
    for (const child of node.children) {
      walk(child, visit)
    }
  }
}

function spanOf(node: Nodes): { start: number; end: number } {
  return { start: node.position!.start.offset!, end: node.position!.end.offset! }
}

function redactBody(body: string, context: Context): string {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(body)
  const cuts: Cut[] = []
  const code: { start: number; end: number }[] = []
  const html: { start: number; end: number }[] = []
  const definitions = new Map<string, string>()
  walk(tree, (node) => {
    if (node.type === 'definition' && !definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url)
    }
  })
  walk(tree, (node) => {
    if (node.type === 'code' || node.type === 'inlineCode') {
      code.push(spanOf(node))
    } else if (node.type === 'html') {
      html.push(spanOf(node))
    } else if (node.type === 'definition') {
      if (!mayKeep(node.url, context)) {
        cuts.push({ ...spanOf(node), text: '' })
      }
    } else {
      const address =
        node.type === 'link' || node.type === 'image'
          ? node.url
          : node.type === 'linkReference' || node.type === 'imageReference'
            ? definitions.get(node.identifier)
            : undefined
      if (address !== undefined && !mayKeep(address, context)) {
        const span = spanOf(node)
        cuts.push({ ...span, text: WIKI_HIDDEN_LINK })
      }
    }
  })

  const inside = (ranges: typeof code, at: number): boolean =>
    ranges.some((range) => at >= range.start && at < range.end)

  for (const match of body.matchAll(WIKI_LINK)) {
    const name = match[1].split(/\\?\|/)[0].split('#')[0].trim()
    const address = !name || /\.[a-z0-9]+$/i.test(name) ? name : `${name}.md`
    if (name && !inside(code, match.index) && !mayKeep(address, context)) {
      cuts.push({
        start: match.index,
        end: match.index + match[0].length,
        text: WIKI_HIDDEN_LINK
      })
    }
  }
  // Markdown inside an HTML block is not parsed into link nodes.
  for (const match of body.matchAll(INLINE_LINK)) {
    if (inside(html, match.index) && !mayKeep(match[2], context)) {
      cuts.push({
        start: match.index,
        end: match.index + match[0].length,
        text: WIKI_HIDDEN_LINK
      })
    }
  }
  for (const match of body.matchAll(HTML_TAG)) {
    const addresses = [...match[2].matchAll(HTML_ADDRESS)].flatMap((attribute) => {
      const value = attribute[2] ?? attribute[3] ?? attribute[4] ?? ''
      return attribute[1].toLowerCase() === 'srcset'
        ? value.split(',').map((entry) => entry.trim().split(/\s+/)[0])
        : [value]
    })
    if (inside(code, match.index) || addresses.every((address) => mayKeep(address, context))) {
      continue
    }
    let end = match.index + match[0].length
    if (match[1].toLowerCase() === 'a') {
      const close = /<\/a\s*>/i.exec(body.slice(end))
      end += close ? close.index + close[0].length : 0
    }
    cuts.push({ start: match.index, end, text: WIKI_HIDDEN_LINK })
  }

  return applyCuts(body, cuts)
}

function applyCuts(body: string, cuts: Cut[]): string {
  cuts.sort((a, b) => a.start - b.start || b.end - a.end)
  let result = ''
  let done = 0
  for (const cut of cuts) {
    if (cut.start >= done) {
      result += body.slice(done, cut.start) + cut.text
    }
    done = Math.max(done, cut.end)
  }
  return result + body.slice(done)
}

/** undefined means the value is removed. */
function redactFields(fields: object, isReference: boolean, context: Context): object {
  return Object.fromEntries(
    Object.entries(fields).flatMap(([key, item]) => {
      if (namesHiddenPath(key, context)) {
        return []
      }
      const kept = redactField(item, isReference || REFERENCE_KEY.test(key), context)
      return kept === undefined ? [] : [[key, kept]]
    })
  )
}

function redactField(value: unknown, isReference: boolean, context: Context): unknown {
  if (Array.isArray(value)) {
    return value
      .map((item) => redactField(item, isReference, context))
      .filter((item) => item !== undefined)
  }
  if (value !== null && typeof value === 'object') {
    return redactFields(value, isReference, context)
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return value
  }
  if (value.includes('](') || value.includes('[[')) {
    return redactBody(value, context)
  }
  if (isReference) {
    return mayKeep(value, context) ? value : undefined
  }
  return namesHiddenPath(value, context) ? undefined : value
}

function namesHiddenPath(value: string, context: Context): boolean {
  const rest = value.replace(WEB_URL, '').replace(/\d{4}\/\d{1,2}\/\d{1,2}/g, '')
  // A slash inside spaced prose ("A/B test") is not a path.
  const pathLike =
    /\.(?:md|markdown|txt)(?![a-z0-9])|^\s*(?:~|file:|[a-z]:|\.{0,2}[\\/])/i.test(rest) ||
    /^\S*[\\/]\S*$/.test(rest.trim())
  return pathLike && !mayKeep(value, context)
}

/** The copy of a document that may be sent: links and paths to anything not included are gone. */
export function redactWikiDocumentForSending(
  content: string,
  documentPath: string,
  isIncluded: (path: string) => boolean
): string {
  const context = { documentPath, isIncluded }
  const text = content.replace(/^\uFEFF/, '')
  const { fields, body } = parseWikiDocument(text)
  if (fields) {
    const kept = redactFields(fields, false, context)
    const yaml = Object.keys(kept).length > 0 ? stringify(kept, { lineWidth: 0 }) : ''
    return `${yaml && `---\n${yaml}---\n`}${redactBody(body, context)}`
  }
  const block = extractFrontMatter(text)
  // Unreadable front matter is dropped; prose between two `---` rules is not front matter.
  const looksLikeFields =
    block && (block.raw.startsWith('+++') || /^[^\n:]+:(?:\s|$)/m.test(block.raw))
  return redactBody(looksLikeFields ? block.body : text, context)
}
