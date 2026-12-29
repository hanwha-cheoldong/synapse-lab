import { describe, expect, it, vi } from 'vitest'
import { GOOGLE_TRANSLATE_ENDPOINT, translateChunkWithGoogle } from './google-translate-client'

function jsonResponse(payload: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=UTF-8' },
    ...init
  })
}

describe('translateChunkWithGoogle', () => {
  it('posts form-urlencoded text and parses translated segments', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse([
        [
          ['안녕하세요 ', 'Hello '],
          ['세계', 'world']
        ],
        null,
        'en'
      ])
    )

    const result = await translateChunkWithGoogle('Hello world', { fetchImpl: fetchMock })

    expect(result).toEqual({ ok: true, text: '안녕하세요 세계' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(GOOGLE_TRANSLATE_ENDPOINT)
    expect(init?.method).toBe('POST')
    expect(init?.redirect).toBe('error')
    expect(new Headers(init?.headers).get('content-type')).toContain(
      'application/x-www-form-urlencoded'
    )
    expect(init?.body).toBe('q=Hello+world')
  })

  it('classifies HTTP 429 as rateLimited without retrying and cancels unconsumed body', async () => {
    const cancel = vi.fn(async () => undefined)
    const stream = new ReadableStream({
      start() {
        // leave open to verify cancel
      },
      cancel
    })
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(stream, { status: 429, headers: { 'content-type': 'text/plain' } })
    )

    const result = await translateChunkWithGoogle('Hello', { fetchImpl: fetchMock })

    expect(result.ok).toBe(false)
    if (!result.ok && !result.canceled) {
      expect(result.code).toBe('rateLimited')
    }
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(cancel).toHaveBeenCalledTimes(1)
  })

  it('classifies HTTP 403/503 and HTML responses as blocked without retrying', async () => {
    for (const status of [403, 503]) {
      const fetchMock = vi.fn<typeof fetch>(async () => new Response('denied', { status }))
      const result = await translateChunkWithGoogle('Hello', { fetchImpl: fetchMock })
      expect(result.ok).toBe(false)
      if (!result.ok && !result.canceled) {
        expect(result.code).toBe('blocked')
      }
      expect(fetchMock).toHaveBeenCalledTimes(1)
    }

    const htmlFetch = vi.fn<typeof fetch>(
      async () =>
        new Response('<html><body>Our systems have detected unusual traffic</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' }
        })
    )
    const htmlResult = await translateChunkWithGoogle('Hello', { fetchImpl: htmlFetch })
    expect(htmlResult.ok).toBe(false)
    if (!htmlResult.ok && !htmlResult.canceled) {
      expect(htmlResult.code).toBe('blocked')
    }
  })

  it('rejects redirects as blocked and oversized responses as invalidResponse', async () => {
    const redirectFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError('redirect mode is set to error')
    })
    const redirectResult = await translateChunkWithGoogle('Hello', { fetchImpl: redirectFetch })
    expect(redirectResult.ok).toBe(false)
    if (!redirectResult.ok && !redirectResult.canceled) {
      expect(redirectResult.code).toBe('blocked')
    }

    const bigPayload = JSON.stringify([[['x'.repeat(256), 'a']]])
    const bigFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(bigPayload, {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
    )
    const bigResult = await translateChunkWithGoogle('Hello', {
      fetchImpl: bigFetch,
      maxResponseBytes: 64
    })
    expect(bigResult.ok).toBe(false)
    if (!bigResult.ok && !bigResult.canceled) {
      expect(bigResult.code).toBe('invalidResponse')
    }
  })

  it('classifies malformed JSON, network errors, timeouts, and external abort', async () => {
    const badJsonFetch = vi.fn<typeof fetch>(
      async () => new Response('{"unexpected":true}', { status: 200 })
    )
    const badJson = await translateChunkWithGoogle('Hello', { fetchImpl: badJsonFetch })
    expect(badJson.ok).toBe(false)
    if (!badJson.ok && !badJson.canceled) {
      expect(badJson.code).toBe('invalidResponse')
    }

    const netFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed')
    })
    const net = await translateChunkWithGoogle('Hello', { fetchImpl: netFetch })
    expect(net.ok).toBe(false)
    if (!net.ok && !net.canceled) {
      expect(net.code).toBe('networkError')
    }

    const slowFetch = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError'))
          )
        })
    )
    const timedOut = await translateChunkWithGoogle('Hello', {
      fetchImpl: slowFetch,
      timeoutMs: 15
    })
    expect(timedOut.ok).toBe(false)
    if (!timedOut.ok && !timedOut.canceled) {
      expect(timedOut.code).toBe('timedOut')
    }

    const controller = new AbortController()
    const abortPromise = translateChunkWithGoogle('Hello', {
      fetchImpl: slowFetch,
      signal: controller.signal,
      timeoutMs: 5_000
    })
    controller.abort()
    const aborted = await abortPromise
    expect(aborted).toEqual({ ok: false, canceled: true })
  })
})
