const DEFAULT_MAX_TEXT_CHARS = 16_000

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' '
}

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match
  })
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function detectStorageLossRisk(storageHtml: string): {
  hasMacros: boolean
  hasTables: boolean
  warning: string | null
} {
  const hasMacros = /<ac:(?:structured-)?macro\b/i.test(storageHtml)
  const hasTables = /<table\b/i.test(storageHtml)
  if (!hasMacros && !hasTables) {
    return { hasMacros: false, hasTables: false, warning: null }
  }
  const items: string[] = []
  if (hasMacros) {
    items.push('Confluence macros')
  }
  if (hasTables) {
    items.push('tables')
  }
  return {
    hasMacros,
    hasTables,
    warning: `Existing page contains ${items.join(' and ')}; overwriting with plain text may lose formatting or macro data.`
  }
}

export function storageFormatToPlainText(
  storageHtml: string,
  maxChars = DEFAULT_MAX_TEXT_CHARS
): {
  text: string
  truncated: boolean
  hasMacros: boolean
  hasTables: boolean
  originalLength: number
} {
  const { hasMacros, hasTables } = detectStorageLossRisk(storageHtml)
  const withoutScripts = storageHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
  const withMacroPlaceholders = withoutScripts.replace(
    /<ac:structured-macro\b[^>]*\bac:name="([^"]+)"[^>]*>[\s\S]*?<\/ac:structured-macro>/gi,
    (_match, name: string) => `\n[macro: ${decodeHtmlEntities(name)}]\n`
  )
  const withLineBreaks = withMacroPlaceholders
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote|pre)>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, '\t')
    .replace(/<[^>]+>/g, '')
  const decoded = decodeHtmlEntities(withLineBreaks)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const originalLength = decoded.length
  const safeLimit = Math.max(100, Math.floor(maxChars))
  if (originalLength <= safeLimit) {
    return { text: decoded, truncated: false, hasMacros, hasTables, originalLength }
  }
  return {
    text: decoded.slice(0, safeLimit),
    truncated: true,
    hasMacros,
    hasTables,
    originalLength
  }
}

export function plainTextToStorageFormat(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) {
    return '<p></p>'
  }
  return normalized
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`)
    .join('')
}
