import { describe, expect, it } from 'vitest'
import { classifyMultiAnswerFailure } from './bot-multi-answer-failure'

describe('classifyMultiAnswerFailure', () => {
  it.each([
    [{ error: 'Not logged in · Please run /login' }, 'notLoggedIn'],
    [{ error: 'The agent is not signed in.' }, 'notLoggedIn'],
    [{ error: 'HTTP 401 Unauthorized' }, 'notLoggedIn'],
    [{ error: 'Your credit balance is too low' }, 'usageLimited'],
    [{ error: 'rate limit exceeded (429)' }, 'usageLimited'],
    [{ error: 'failed', usageLimited: true }, 'usageLimited'],
    [{ error: 'timeout' }, 'timedOut'],
    [{ error: 'unavailable' }, 'unavailable'],
    [{ error: 'spawn claude ENOENT' }, 'unavailable'],
    [{ error: 'Segmentation fault' }, 'unknown'],
    [{}, 'unknown']
  ])('%j -> %s', (failure, code) => {
    expect(classifyMultiAnswerFailure(failure)).toBe(code)
  })
})
