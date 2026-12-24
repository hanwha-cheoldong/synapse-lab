import { isMap, parseDocument } from 'yaml'
import {
  extractFrontMatter,
  frontMatterLineEnding,
  prependFrontMatter
} from '../markdown/markdown-front-matter'

export type WikiDocumentParts = {
  /** Front matter block as written, or '' when the file has none. */
  frontMatter: string
  body: string
  /** null when there is no front matter or it is not a readable YAML mapping. */
  fields: Record<string, unknown> | null
}

function parseYamlBlock(frontMatter: string): ReturnType<typeof parseDocument> | null {
  if (!frontMatter.replace(/^\uFEFF/, '').startsWith('---')) {
    return null
  }
  const inner = frontMatter.trimEnd().split('\n').slice(1, -1).join('\n')
  const document = parseDocument(inner)
  return document.errors.length === 0 && isMap(document.contents) ? document : null
}

export function parseWikiDocument(content: string): WikiDocumentParts {
  const block = extractFrontMatter(content)
  if (!block) {
    return { frontMatter: '', body: content, fields: null }
  }
  let fields: Record<string, unknown> | null = null
  try {
    fields = parseYamlBlock(block.raw)?.toJS() ?? null
  } catch {
    // Too many aliases and the like: still an ordinary document.
  }
  return { frontMatter: block.raw, body: block.body, fields }
}

/** Saves a new body and/or fields. Fields the app does not know, and their comments, stay. */
export function composeWikiDocument(
  original: string,
  changes: { body?: string; fields?: Record<string, unknown> }
): string {
  const { frontMatter, body } = parseWikiDocument(original)
  const nextBody = changes.body ?? body
  if (!changes.fields) {
    return prependFrontMatter(frontMatter, nextBody)
  }
  const document = frontMatter ? parseYamlBlock(frontMatter) : parseDocument('{}')
  if (!document) {
    // Rewriting a block we cannot read would drop what the user wrote there.
    throw new Error('Cannot set fields: the document front matter is not readable YAML')
  }
  if (!frontMatter && isMap(document.contents)) {
    document.contents.flow = false
  }
  for (const [key, value] of Object.entries(changes.fields)) {
    document.set(key, value)
  }
  const eol = frontMatter ? frontMatterLineEnding(frontMatter) : '\n'
  const bom = frontMatter.startsWith('\uFEFF') ? '\uFEFF' : ''
  const yaml = document.toString({ lineWidth: 0 }).replaceAll('\n', eol)
  return `${bom}---${eol}${yaml}---${eol}${nextBody}`
}
