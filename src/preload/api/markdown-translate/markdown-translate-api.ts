import type {
  MarkdownTranslateOutcome,
  MarkdownTranslateProgress,
  MarkdownTranslateRequest
} from '../../../shared/markdown-translate/markdown-translate-types'

export type MarkdownTranslateApi = {
  run: (request: MarkdownTranslateRequest) => Promise<MarkdownTranslateOutcome>
  cancel: (requestId: string) => Promise<void>
  onProgress: (listener: (progress: MarkdownTranslateProgress) => void) => () => void
}
