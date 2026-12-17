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

const SHORT_MESSAGE_CHARS = 300
const SENTINELS = new Set(['failed', 'timeout', 'unavailable'])

export type MultiAnswerFailureView = {
  code: MultiAnswerFailureCode
  /** The agent's own words, kept for the folded details only. */
  detail: string | null
  /** False when the answer text is only the agent's error message. */
  showText: boolean
}

/** A failed answer's cause plus what to show: the CLI's error message must not pose as an answer. */
export function describeMultiAnswerFailure(answer: {
  error?: string
  text: string
  usageLimited?: boolean
}): MultiAnswerFailureView {
  const error = answer.error?.trim() ?? ''
  const text = answer.text.trim()
  const fromError = classifyMultiAnswerFailure({ error, usageLimited: answer.usageLimited })
  const shortText = text !== '' && text.length <= SHORT_MESSAGE_CHARS
  const fromText = shortText ? classifyMultiAnswerFailure({ error: text }) : 'unknown'
  const textIsMessage = shortText && (text === error || fromText !== 'unknown')
  const details = [error, textIsMessage ? text : ''].filter(
    (part, index, all) => part !== '' && !SENTINELS.has(part) && all.indexOf(part) === index
  )
  return {
    code: fromError !== 'unknown' ? fromError : textIsMessage ? fromText : 'unknown',
    detail: details.length > 0 ? details.join('\n') : null,
    showText: text !== '' && !textIsMessage
  }
}
