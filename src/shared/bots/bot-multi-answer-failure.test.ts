import { describe, expect, it } from 'vitest'
import { classifyMultiAnswerFailure, describeMultiAnswerFailure } from './bot-multi-answer-failure'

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

describe('describeMultiAnswerFailure', () => {
  it('keeps the CLI error message out of the answer body and in the details', () => {
    expect(
      describeMultiAnswerFailure({
        error: 'Credit balance is too low',
        text: 'Credit balance is too low'
      })
    ).toEqual({ code: 'usageLimited', detail: 'Credit balance is too low', showText: false })
  })

  it('finds the cause in a short text when the error is only a placeholder', () => {
    expect(
      describeMultiAnswerFailure({ error: 'failed', text: 'Not logged in · Please run /login' })
    ).toEqual({
      code: 'notLoggedIn',
      detail: 'Not logged in · Please run /login',
      showText: false
    })
  })

  it('still shows a real partial answer that a timeout cut off', () => {
    const text = 'Here is the summary so far. '.repeat(20)
    expect(describeMultiAnswerFailure({ error: 'timeout', text })).toEqual({
      code: 'timedOut',
      detail: null,
      showText: true
    })
  })
})
