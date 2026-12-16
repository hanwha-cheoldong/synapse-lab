export type MultiAnswerFailureCode =
  | 'notLoggedIn'
  | 'usageLimited'
  | 'timedOut'
  | 'unavailable'
  | 'unknown'

const LOGIN_PATTERN =
  /not (?:signed|logged) in|please run \/login|\/login|log ?in|sign ?in|unauthori[sz]ed|authenticat|credential|invalid api key|\b401\b/i
const USAGE_PATTERN =
  /usage limit|rate limit|quota|credit|insufficient|billing|out of (?:extra )?usage|\b429\b/i
const TIMED_OUT_PATTERN = /^timeout$|timed out|took longer than/i
const UNAVAILABLE_PATTERN = /^unavailable$|not found|ENOENT|not installed|failed to start/i

/** Sorts a failed answer into the few causes worth a localized message; the rest stay 'unknown'. */
export function classifyMultiAnswerFailure(failure: {
  error?: string
  usageLimited?: boolean
}): MultiAnswerFailureCode {
  if (failure.usageLimited) {
    return 'usageLimited'
  }
  const text = failure.error?.trim() ?? ''
  if (TIMED_OUT_PATTERN.test(text)) {
    return 'timedOut'
  }
  if (UNAVAILABLE_PATTERN.test(text)) {
    return 'unavailable'
  }
  if (USAGE_PATTERN.test(text)) {
    return 'usageLimited'
  }
  if (LOGIN_PATTERN.test(text)) {
    return 'notLoggedIn'
  }
  return 'unknown'
}
