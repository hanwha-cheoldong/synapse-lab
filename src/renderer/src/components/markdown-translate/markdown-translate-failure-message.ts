import type { useTranslate } from '@/i18n/use-translate'
import type { MarkdownTranslateFailureCode } from '../../../../shared/markdown-translate/markdown-translate-failure'

type TranslateFn = ReturnType<typeof useTranslate>

/** Localized cause for the common failures; null leaves the raw detail visible. */
export function markdownTranslateFailureMessage(
  t: TranslateFn,
  code: MarkdownTranslateFailureCode,
  isGoogle: boolean
): string | null {
  switch (code) {
    case 'notLoggedIn':
      return t(
        'markdownTranslate.reason.notLoggedIn',
        'The AI is not signed in. Sign in to it in a terminal, then try again.'
      )
    case 'timedOut':
      return isGoogle
        ? t(
            'markdownTranslate.reason.googleTimedOut',
            'Google Translate took too long to answer. Try again later.'
          )
        : t(
            'markdownTranslate.reason.timedOut',
            'The AI took too long to answer. Try again, or pick another AI.'
          )
    case 'notInstalled':
      return t(
        'markdownTranslate.reason.notInstalled',
        'The AI could not be started. Check that it is installed.'
      )
    case 'tokensChanged':
      return isGoogle
        ? t(
            'markdownTranslate.reason.googleTokensChanged',
            'Google Translate altered text that must stay as is (code, links). No result window was opened.'
          )
        : t(
            'markdownTranslate.reason.tokensChanged',
            'The AI altered text that must stay as is (code, links). Try again.'
          )
    case 'tooLong':
      return t('markdownTranslate.reason.tooLong', 'The document is too long for this AI.')
    case 'rateLimited':
      return t(
        'markdownTranslate.reason.rateLimited',
        'Too many requests to Google Translate (HTTP 429). Try again later.'
      )
    case 'blocked':
      return t(
        'markdownTranslate.reason.blocked',
        'Google Translate blocked or redirected the request. Try again later.'
      )
    case 'networkError':
      return t(
        'markdownTranslate.reason.networkError',
        'Could not reach Google Translate. Check your network connection or proxy.'
      )
    case 'invalidResponse':
      return t(
        'markdownTranslate.reason.invalidResponse',
        'Google Translate returned an unexpected response.'
      )
    case 'unknown':
      return null
  }
}
