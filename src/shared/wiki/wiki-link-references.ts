import type { Nodes } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { isMap, isScalar, isSeq, parseDocument } from 'yaml'
import { extractFrontMatter } from '../markdown/markdown-front-matter'
import { resolveWikiLinkTarget } from './wiki-link-target'

const REFERENCE_FIELDS = new Set(['related', 'replaces', 'links'])

/** One place in a document that names another wiki file by relative path. */
export type WikiReference = {
  kind: 'link' | 'field'
  /** Wiki-relative file the address leads to. */
  target: string
  /** The address alone: no angle brackets; a quoted field value keeps its quotes. */
  start: number
  end: number
}

function localTarget(documentPath: string, address: string): string | null {
  const resolved = resolveWikiLinkTarget(documentPath, address)
  return typeof resolved === 'string' ? null : resolved.path
}

/** Span of the destination inside a link or definition, angle brackets excluded. */
function destinationSpan(source: string, marker: string, from: number): [number, number] | null {
  const at = from === 0 ? source.lastIndexOf(marker) : source.indexOf(marker)
  if (at === -1) {
    return null
  }
  let start = at + marker.length
  while (/\s/.test(source[start] ?? '')) {
    start += 1
  }
  if (source[start] === '<') {
    const close = source.indexOf('>', start + 1)
    return close === -1 ? null : [start + 1, close]
  }
  let depth = 0
  let end = start
  for (; end < source.length; end += 1) {
    const char = source[end]
    if (char === '\\') {
      end += 1
    } else if (/\s/.test(char) || (char === ')' && depth === 0)) {
      break
    } else if (char === '(') {
      depth += 1
    } else if (char === ')') {
      depth -= 1
    }
  }
  return end > start ? [start, end] : null
}

function bodyReferences(content: string, documentPath: string): WikiReference[] {
  const block = extractFrontMatter(content)
  let offset = block ? block.raw.length : 0
  if (content.startsWith('\uFEFF') && !block) {
    offset = 1
  }
  const body = content.slice(offset)
  const found: WikiReference[] = []
  const visit = (node: Nodes): void => {
    if (node.type === 'link' || node.type === 'definition') {
      const target = localTarget(documentPath, node.url)
      const from = node.position!.start.offset!
      const source = body.slice(from, node.position!.end.offset!)
      const span =
        target === null
          ? null
          : node.type === 'link'
            ? destinationSpan(source, '](', 0)
            : destinationSpan(source, ']:', 1)
      if (target !== null && span) {
        found.push({
          kind: 'link',
          target,
          start: offset + from + span[0],
          end: offset + from + span[1]
        })
      }
    }
    if ('children' in node) {
      node.children.forEach(visit)
    }
  }
  visit(unified().use(remarkParse).use(remarkGfm).parse(body))
  return found
}

/** `related`, `replaces` and `links` paths in YAML front matter. */
export function wikiFieldReferences(content: string, documentPath: string): WikiReference[] {
  const raw = extractFrontMatter(content)?.raw
  if (!raw || !raw.replace(/^\uFEFF/, '').startsWith('---')) {
    return []
  }
  const offset = raw.indexOf('\n') + 1
  const document = parseDocument(raw.trimEnd().split('\n').slice(1, -1).join('\n'))
  if (document.errors.length > 0 || !isMap(document.contents)) {
    return []
  }
  const found: WikiReference[] = []
  for (const pair of document.contents.items) {
    if (!isScalar(pair.key) || !REFERENCE_FIELDS.has(String(pair.key.value))) {
      continue
    }
    for (const item of isSeq(pair.value) ? pair.value.items : [pair.value]) {
      if (!isScalar(item) || typeof item.value !== 'string' || !item.range) {
        continue
      }
      // Block scalars span lines; they are left as written.
      if (item.type === 'BLOCK_LITERAL' || item.type === 'BLOCK_FOLDED') {
        continue
      }
      const target = localTarget(documentPath, item.value)
      if (target !== null) {
        found.push({
          kind: 'field',
          target,
          start: offset + item.range[0],
          end: offset + item.range[1]
        })
      }
    }
  }
  return found
}

export function extractWikiReferences(content: string, documentPath: string): WikiReference[] {
  return [
    ...wikiFieldReferences(content, documentPath),
    ...bodyReferences(content, documentPath)
  ].sort((a, b) => a.start - b.start)
}

// Two levels of parentheses cover names like `a(1).md`.
const ADDRESS =
  /\]\(\s*(<[^>\n]*>|(?:\\.|[^()\s\\]|\((?:[^()\s]|\([^()\s]*\))*\))+)|^ {0,3}\[[^\]\n]+\]:\s*(<[^>\n]*>|\S+)/gm

/** A cheap superset of what `extractWikiReferences` finds, to skip parsing most documents. */
export function wikiReferenceCandidates(
  content: string,
  documentPath: string
): { targets: Set<string>; alwaysParse: boolean } {
  const targets = new Set(wikiFieldReferences(content, documentPath).map((ref) => ref.target))
  let alwaysParse = false
  for (const match of content.matchAll(ADDRESS)) {
    const address = (match[1] ?? match[2]).replace(/\\(?=[!-/:-@[-`{-~])/g, '')
    // Character references are decoded only by the parser.
    alwaysParse ||= address.includes('&')
    const target = localTarget(documentPath, address)
    if (target !== null) {
      targets.add(target)
    }
  }
  return { targets, alwaysParse }
}

function relativeAddress(fromDocument: string, target: string): string {
  const from = fromDocument.split('/').slice(0, -1)
  const to = target.split('/')
  let shared = 0
  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) {
    shared += 1
  }
  return [...from.slice(shared).map(() => '..'), ...to.slice(shared)].join('/')
}

const percent = (char: string): string =>
  `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`

function balancedParentheses(text: string): boolean {
  let depth = 0
  for (const char of text) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0
    if (depth < 0) {
      return false
    }
  }
  return depth === 0
}

/** The new text for one address, written the way the old one was. */
function rewrittenAddress(
  content: string,
  ref: WikiReference,
  documentPath: string,
  target: string
): string {
  const source = content.slice(ref.start, ref.end)
  const quote = ref.kind === 'field' && /^["']/.test(source) ? source[0] : ''
  const written = quote ? source.slice(1, -1) : source
  const hash = written.indexOf('#')
  const oldPath = hash === -1 ? written : written.slice(0, hash)
  const fragment = hash === -1 ? '' : written.slice(hash)
  let path = relativeAddress(documentPath, target)
  if (oldPath.startsWith('./') && !path.startsWith('../')) {
    path = `./${path}`
  }
  if (/%[0-9a-f]{2}/i.test(oldPath)) {
    path = path
      .split('/')
      .map((part) => encodeURIComponent(part).replace(/[()']/g, percent))
      .join('/')
  } else {
    path = path.replace(/[%#?]/g, percent)
    if (ref.kind === 'link' && content[ref.start - 1] !== '<') {
      path = path.replace(/[\s<>]/g, percent)
      if (!balancedParentheses(path)) {
        path = path.replace(/[()]/g, percent)
      }
    }
  }
  const value = `${path}${fragment}`
  if (ref.kind === 'link') {
    return value
  }
  if (quote === "'") {
    return `'${value.replaceAll("'", "''")}'`
  }
  const needsQuotes = /^[\s\-?:,[\]{}#&*!|>'"%@`]|: | #|[[\]{},]/.test(value)
  return quote || needsQuotes ? JSON.stringify(value) : value
}

export type WikiRewrite =
  | { ok: true; content: string; changed: number }
  | { ok: false; reason: 'verify' }

/**
 * Points references at `to` instead of `from`. When the document itself moved
 * (`oldPath` to `newPath`), its other relative addresses are kept leading to the same files.
 */
export function rewriteWikiReferences(
  content: string,
  oldPath: string,
  newPath: string,
  from: string,
  to: string
): WikiRewrite {
  const refs = extractWikiReferences(content, oldPath)
  const expected = refs.map((ref) => (ref.target === from ? to : ref.target))
  let result = ''
  let done = 0
  let changed = 0
  refs.forEach((ref, index) => {
    const current = content.slice(ref.start, ref.end).replace(/^(["'])(.*)\1$/, '$2')
    if (ref.start < done || localTarget(newPath, current) === expected[index]) {
      return
    }
    result += content.slice(done, ref.start)
    result += rewrittenAddress(content, ref, newPath, expected[index])
    done = ref.end
    changed += 1
  })
  result += content.slice(done)
  const after = extractWikiReferences(result, newPath).map((ref) => ref.target)
  // A deeper folder can turn an untouched out-of-wiki address into a wiki one, so extras are fine.
  let found = 0
  for (const target of after) {
    found += target === expected[found] ? 1 : 0
  }
  return found === expected.length
    ? { ok: true, content: result, changed }
    : { ok: false, reason: 'verify' }
}
