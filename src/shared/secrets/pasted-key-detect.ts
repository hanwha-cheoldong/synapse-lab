/** Key formats recognized in pasted text. Deliberately strict: a miss is acceptable, a false hit on
 *  ordinary code is not. Meant to be shared by every surface that judges "is this a key". */
export type PastedKeyMatch = {
  start: number
  end: number
  /** Provider name, safe to show. */
  name: string
  /** The format's prefix and a few characters; never the whole value. */
  preview: string
}

type KeyFormat = { name: string; prefix: string; body: string }

// Specific prefixes come before `sk-`, so each key keeps its provider's name.
const KEY_FORMATS: readonly KeyFormat[] = [
  { name: 'Anthropic', prefix: 'sk-ant-', body: '[A-Za-z0-9_-]{32,}' },
  { name: 'OpenRouter', prefix: 'sk-or-', body: '[A-Za-z0-9_-]{32,}' },
  { name: 'OpenAI', prefix: 'sk-(?:proj|svcacct|admin)-', body: '[A-Za-z0-9_-]{32,}' },
  { name: 'OpenAI', prefix: 'sk-', body: '[A-Za-z0-9]{32,}' },
  { name: 'GitHub', prefix: 'gh[pousr]_', body: '[A-Za-z0-9]{36,}' },
  { name: 'GitHub', prefix: 'github_pat_', body: '[A-Za-z0-9_]{22,}' },
  { name: 'Google', prefix: 'AIza', body: '[A-Za-z0-9_-]{35}' },
  { name: 'Slack', prefix: 'xox[abeoprs]-', body: '(?=[A-Za-z-]*[0-9])[A-Za-z0-9-]{10,}' },
  { name: 'Slack', prefix: 'xapp-', body: '[0-9]-[A-Za-z0-9-]{10,}' },
  { name: 'npm', prefix: 'npm_', body: '[A-Za-z0-9]{36}' },
  { name: 'Linear', prefix: 'lin_api_', body: '[A-Za-z0-9]{32,}' },
  { name: 'Stripe', prefix: '[sr]k_live_', body: '[A-Za-z0-9]{24,}' },
  { name: 'GitLab', prefix: 'glpat-', body: '[A-Za-z0-9_-]{20,}(?:\\.[a-z0-9]{2}\\.[a-z0-9]{9})?' },
  { name: 'Hugging Face', prefix: 'hf_', body: '[A-Za-z0-9]{34}' },
  { name: 'xAI', prefix: 'xai-', body: '[A-Za-z0-9]{32,}' },
  { name: 'Groq', prefix: 'gsk_', body: '[A-Za-z0-9]{40,}' },
  { name: 'Tavily', prefix: 'tvly-(?:dev-|prod-)?', body: '[A-Za-z0-9]{24,}' },
  { name: 'SendGrid', prefix: 'SG\\.', body: '[A-Za-z0-9_-]{22}\\.[A-Za-z0-9_-]{43}' }
]

const KEY_PATTERNS = KEY_FORMATS.map(({ name, prefix, body }) => ({
  name,
  pattern: new RegExp(`(?<![A-Za-z0-9_-])(${prefix})${body}(?![A-Za-z0-9_-])`, 'g')
}))

// An unterminated block runs to the end, so a partly copied private key is still caught.
const PRIVATE_KEY_BLOCK =
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----(?:[\s\S]*?-----END (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----|[\s\S]*)/g

// A Google key under a browser-public variable is published by design (e.g. Firebase web config).
const PUBLIC_VARIABLE_BEFORE =
  /(?:^|[\s"'{,.;])(?:VITE_|NEXT_PUBLIC_|EXPO_PUBLIC_|REACT_APP_)[A-Za-z0-9_]*["']?[ \t]*[:=][ \t]*["'`]?$/

const PREVIEW_CHARACTERS = 4

export function detectPastedKeys(text: string): PastedKeyMatch[] {
  const matches: PastedKeyMatch[] = []
  const overlaps = (start: number, end: number): boolean =>
    matches.some((match) => start < match.end && end > match.start)
  for (const found of text.matchAll(PRIVATE_KEY_BLOCK)) {
    matches.push({
      start: found.index,
      end: found.index + found[0].length,
      name: 'Private key',
      preview: '-----BEGIN'
    })
  }
  for (const { name, pattern } of KEY_PATTERNS) {
    for (const found of text.matchAll(pattern)) {
      const start = found.index
      const end = start + found[0].length
      const lineStart = text.lastIndexOf('\n', start - 1) + 1
      if (
        overlaps(start, end) ||
        (name === 'Google' && PUBLIC_VARIABLE_BEFORE.test(text.slice(lineStart, start)))
      ) {
        continue
      }
      matches.push({
        start,
        end,
        name,
        preview: found[0].slice(0, found[1].length + PREVIEW_CHARACTERS)
      })
    }
  }
  return matches.sort((a, b) => a.start - b.start)
}
