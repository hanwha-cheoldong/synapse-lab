export type MarkdownTranslateFailureCode =
  | 'notLoggedIn'
  | 'timedOut'
  | 'notInstalled'
  | 'tokensChanged'
  | 'tooLong'
  | 'rateLimited'
  | 'blocked'
  | 'networkError'
  | 'invalidResponse'
  | 'unknown'

const LOGIN_PATTERN =
  /not logged in|please run \/login|\/login|log in|sign in|unauthori[sz]ed|authenticat|invalid api key|api key|\b401\b/i
const TOO_LONG_PATTERN =
  /prompt is too long|too large|too long|context (?:length|window)|exceeds? the (?:maximum|limit)|token limit/i
const NOT_INSTALLED_PATTERN = /not found|ENOENT|could not be started|failed to start|not installed/i
const TIMED_OUT_PATTERN = /timed out|took longer than/i

/** Sorts an agent failure into the few causes worth a Korean message; the rest stay 'unknown'. */
export function classifyTranslateFailure(failure: {
  error: string
  errorCode?: string
  errorDetail?: string
}): MarkdownTranslateFailureCode {
  const code = failure.errorCode ?? ''
  if (code === 'timedOut') {
    return 'timedOut'
  }
  if (
    code === 'agentBinaryNotFound' ||
    code === 'agentCouldNotStart' ||
    code === 'agentFailedToStart'
  ) {
    return 'notInstalled'
  }
  if (code.startsWith('promptTooLarge')) {
    return 'tooLong'
  }
  const text = `${failure.error}\n${failure.errorDetail ?? ''}`
  if (LOGIN_PATTERN.test(text)) {
    return 'notLoggedIn'
  }
  if (TIMED_OUT_PATTERN.test(text)) {
    return 'timedOut'
  }
  if (TOO_LONG_PATTERN.test(text)) {
    return 'tooLong'
  }
  if (NOT_INSTALLED_PATTERN.test(text)) {
    return 'notInstalled'
  }
  return 'unknown'
}
