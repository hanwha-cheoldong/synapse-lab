// Markdown that must survive translation verbatim is swapped for tokens before the text leaves the app.
const TOKEN_OPEN = '⟦'
const TOKEN_CLOSE = '⟧'
const TOKEN_PATTERN = /⟦\s*[Pp]\s*(\d+)\s*⟧/g

export type ProtectedMarkdown = { text: string; segments: string[] }

const FENCE_OPEN = /^[ \t]*(`{3,}|~{3,})/
const LIST_ITEM_START = /^[ \t]{0,3}(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)/
const INDENTED_CODE_LINE = /^(?: {4}|\t)/
const BLANK_LINE = /^[ \t]*\r?$/
const FRONTMATTER = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?=\r?\n|$)/
const HTML_COMMENT = /<!--[\s\S]*?-->/g
const INLINE_CODE = /(`+)(?!`)((?:(?!\r?\n[ \t]*\r?\n)[\s\S])*?[^`])\1(?!`)/g
const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>/g
const AUTOLINK = /<(?:https?|mailto|ftp):[^>\s]*>/g
const LINK_DESTINATION =
  /\]\(\s*(?:<[^>\n]*>|[^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?\s*\)/g
const REFERENCE_DEFINITION = /^ {0,3}\[[^\]\n]+\]:[ \t]*\S.*$/gm
const REFERENCE_LABEL = /\]\[[^\]\n]*\]/g
const BARE_URL = /https?:\/\/[^\s<>)\]⟦]+/g
const RESERVED_CHARS = /[⟦⟧]/g

function fencedCodeRanges(text: string): [number, number][] {
  const ranges: [number, number][] = []
  const lines = text.split('\n')
  let offset = 0
  let open: { marker: string; start: number } | null = null
  for (const line of lines) {
    const lineEnd = offset + line.length
    if (!open) {
      const match = FENCE_OPEN.exec(line)
      if (match) {
        open = { marker: match[1], start: offset }
      }
    } else {
      const trimmed = line.trim().replace(/\r$/, '')
      if (
        trimmed.length >= open.marker.length &&
        trimmed[0] === open.marker[0] &&
        [...trimmed].every((char) => char === trimmed[0])
      ) {
        ranges.push([open.start, lineEnd])
        open = null
      }
    }
    offset = lineEnd + 1
  }
  if (open) {
    ranges.push([open.start, text.length])
  }
  return ranges
}

function indentedCodeRanges(text: string): [number, number][] {
  const ranges: [number, number][] = []
  const lines = text.split('\n')
  let offset = 0
  let inBlock = false
  let inList = false
  let blockStart = -1
  let blockEnd = -1
  let prevBlank = true

  for (const line of lines) {
    const lineEnd = offset + line.length
    const isBlank = BLANK_LINE.test(line)
    const isIndented = !isBlank && INDENTED_CODE_LINE.test(line)

    if (inBlock) {
      if (isBlank) {
        prevBlank = true
      } else if (isIndented) {
        blockEnd = lineEnd
        prevBlank = false
      } else {
        ranges.push([blockStart, blockEnd])
        inBlock = false
        inList = LIST_ITEM_START.test(line)
        prevBlank = false
      }
    } else if (isBlank) {
      prevBlank = true
    } else if (isIndented && prevBlank && !inList) {
      inBlock = true
      blockStart = offset
      blockEnd = lineEnd
      prevBlank = false
    } else {
      if (LIST_ITEM_START.test(line)) {
        inList = true
      } else if (prevBlank && !isIndented) {
        inList = false
      }
      prevBlank = false
    }
    offset = lineEnd + 1
  }
  if (inBlock) {
    ranges.push([blockStart, blockEnd])
  }
  return ranges
}

export function protectMarkdown(source: string): ProtectedMarkdown {
  const segments: string[] = []
  const protect = (value: string): string => {
    segments.push(value)
    return `${TOKEN_OPEN}P${segments.length - 1}${TOKEN_CLOSE}`
  }
  let text = source.replace(RESERVED_CHARS, (char) => protect(char))
  const frontmatter = FRONTMATTER.exec(text)
  if (frontmatter) {
    text = protect(frontmatter[0]) + text.slice(frontmatter[0].length)
  }
  const ranges = fencedCodeRanges(text)
  for (const [start, end] of ranges.toReversed()) {
    text = text.slice(0, start) + protect(text.slice(start, end)) + text.slice(end)
  }
  const indented = indentedCodeRanges(text)
  for (const [start, end] of indented.toReversed()) {
    text = text.slice(0, start) + protect(text.slice(start, end)) + text.slice(end)
  }
  for (const pattern of [
    HTML_COMMENT,
    INLINE_CODE,
    HTML_TAG,
    AUTOLINK,
    LINK_DESTINATION,
    REFERENCE_DEFINITION,
    REFERENCE_LABEL,
    BARE_URL
  ]) {
    text = text.replace(pattern, (match) => {
      const trailing = pattern === BARE_URL ? /[.,;:!?'"]+$/.exec(match)?.[0] : undefined
      return trailing ? protect(match.slice(0, -trailing.length)) + trailing : protect(match)
    })
  }
  return { text, segments }
}

/** Token numbers in order of appearance; a mangled token reads as absent. */
export function tokenIndexes(text: string): number[] {
  return [...text.matchAll(TOKEN_PATTERN)].map((match) => Number(match[1]))
}

/** True when the translation kept every token of the source exactly once. */
export function tokensPreserved(source: string, translated: string): boolean {
  const expected = tokenIndexes(source).toSorted((a, b) => a - b)
  const actual = tokenIndexes(translated).toSorted((a, b) => a - b)
  return expected.length === actual.length && expected.every((value, i) => value === actual[i])
}

export function restoreMarkdown(text: string, segments: readonly string[]): string {
  return text.replace(TOKEN_PATTERN, (match, index: string) => segments[Number(index)] ?? match)
}

/** Whether anything outside tokens, whitespace and punctuation is left to translate. */
export function hasTranslatableText(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text.replace(TOKEN_PATTERN, ''))
}

/** Shows a leading frontmatter block as a yaml code block, so a viewer does not read it as a rule and heading. */
export function frontmatterAsCodeBlock(markdown: string): string {
  const match = FRONTMATTER.exec(markdown)
  if (!match) {
    return markdown
  }
  const block = match[0].replace(/\r\n/g, '\n')
  const fence = block.includes('```') ? '~~~~' : '```'
  return `${fence}yaml\n${block}\n${fence}${markdown.slice(match[0].length)}`
}
