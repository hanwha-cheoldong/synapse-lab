import type { MarkdownTranslateAgentPick } from './markdown-translate-types'

export type MarkdownTranslateSettings = {
  /** Remembered translation engine; absent or null follows the active default AI, 'google' uses Google Translate. */
  markdownTranslateAgent?: MarkdownTranslateAgentPick
}
