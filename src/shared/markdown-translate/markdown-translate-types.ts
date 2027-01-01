import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
import type { MarkdownTranslateFailureCode } from './markdown-translate-failure'

export const MARKDOWN_TRANSLATE_CHANNELS = {
  run: 'markdownTranslate:run',
  cancel: 'markdownTranslate:cancel',
  progress: 'markdownTranslate:progress'
} as const

export const RESULT_WINDOW_CHANNELS = {
  content: 'translationResult:content',
  ready: 'translationResult:ready',
  copy: 'translationResult:copy',
  close: 'translationResult:close'
} as const

/** Past this a document is refused before any agent runs. */
export const MARKDOWN_TRANSLATE_MAX_CHARS = 2_000_000
/** Characters of protected Markdown sent per agent run. */
export const MARKDOWN_TRANSLATE_CHUNK_CHARS = 24_000
/** Per-chunk agent time limit. */
export const MARKDOWN_TRANSLATE_CHUNK_TIMEOUT_MS = 180_000
/** Characters of protected Markdown sent per Google Translate POST request. */
export const MARKDOWN_TRANSLATE_GOOGLE_CHUNK_CHARS = 3_500
/** Per-chunk Google Translate HTTP timeout. */
export const MARKDOWN_TRANSLATE_GOOGLE_TIMEOUT_MS = 20_000
/** Maximum response bytes read from Google Translate. */
export const MARKDOWN_TRANSLATE_GOOGLE_MAX_RESPONSE_BYTES = 2 * 1024 * 1024
/** Pause between sequential Google Translate chunks to reduce 429 bursts. */
export const MARKDOWN_TRANSLATE_GOOGLE_CHUNK_DELAY_MS = 200

export type MarkdownTranslateEngine = 'default' | 'google' | TuiAgent
export type MarkdownTranslateAgentPick = TuiAgent | 'google' | null

export type MarkdownTranslateRequest = {
  requestId: string
  /** One result window per key. */
  fileKey: string
  fileName: string
  text: string
  /** Null follows the active default AI; 'google' uses Google Translate. */
  agent: MarkdownTranslateAgentPick
}

export type MarkdownTranslateOutcome =
  | { status: 'done'; agentLabel: string }
  | { status: 'canceled' }
  | { status: 'unavailable' }
  | {
      status: 'failed'
      reason: string
      code: MarkdownTranslateFailureCode
      chunk?: { index: number; total: number }
    }

export type MarkdownTranslateProgress = { requestId: string; done: number; total: number }

export type TranslationResultContent = {
  title: string
  markdown: string
  copyLabel: string
  copiedLabel: string
}
