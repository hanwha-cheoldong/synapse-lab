import type { TuiAgent } from '../agent-launch/catalog/tui-agent'

export type MarkdownTranslateSettings = {
  /** Remembered translation AI; absent or null follows the active default AI. */
  markdownTranslateAgent?: TuiAgent | null
}
