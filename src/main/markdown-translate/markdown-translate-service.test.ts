import { describe, expect, it, vi } from 'vitest'
import { cancelMarkdownTranslate, translateMarkdown } from './markdown-translate-service'

function googleJson(text: string): Response {
  return new Response(JSON.stringify([[[text, 'src']]]), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  })
}

describe('translateMarkdown with Google Translate', () => {
  it('translates without any installed AI, skips pure code chunks, and preserves formatting', async () => {
    const progress: [number, number][] = []
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      const q = new URLSearchParams(String(init?.body ?? '')).get('q') ?? ''
      return googleJson(q.replace('Hello world', '안녕하세요'))
    })

    const doc = [
      '```ts',
      'const onlyCode = 1',
      '```',
      '',
      'Hello world `keep_me` [docs](https://example.com).'
    ].join('\n')

    const result = await translateMarkdown(
      { requestId: 'g-1', text: doc, agent: 'google' },
      {
        getSettings: () => ({
          defaultTuiAgent: 'blank',
          disabledTuiAgents: ['claude', 'antigravity'],
          agentCmdOverrides: {},
          markdownTranslateAgent: 'google'
        }),
        getAgentEnvResolvers: () => undefined,
        onProgress: (done, total) => progress.push([done, total]),
        googleFetch: fetchMock,
        googleChunkDelayMs: 0,
        googleLabel: 'Google 번역'
      }
    )

    expect(result.outcome).toEqual({ status: 'done', agentLabel: 'Google 번역' })
    expect(result.markdown).toContain('const onlyCode = 1')
    expect(result.markdown).toContain('안녕하세요')
    expect(result.markdown).toContain('`keep_me`')
    expect(result.markdown).toContain('(https://example.com)')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(progress).toEqual([
      [0, 1],
      [1, 1]
    ])
  })

  it('fails the entire translation without returning markdown when a protection token is corrupted (Q4 b)', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => googleJson('토큰이 사라졌습니다'))

    const result = await translateMarkdown(
      { requestId: 'g-2', text: 'See `code` here.', agent: 'google' },
      {
        getSettings: () => ({
          defaultTuiAgent: 'blank',
          disabledTuiAgents: [],
          agentCmdOverrides: {},
          markdownTranslateAgent: 'google'
        }),
        getAgentEnvResolvers: () => undefined,
        onProgress: () => undefined,
        googleFetch: fetchMock,
        googleChunkDelayMs: 0
      }
    )

    expect(result.outcome.status).toBe('failed')
    if (result.outcome.status === 'failed') {
      expect(result.outcome.code).toBe('tokensChanged')
    }
    expect(result.markdown).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops cleanly when canceled mid-request', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError'))
          )
        })
    )

    const pending = translateMarkdown(
      { requestId: 'g-cancel', text: 'Hello world', agent: 'google' },
      {
        getSettings: () => ({
          defaultTuiAgent: 'blank',
          disabledTuiAgents: [],
          agentCmdOverrides: {},
          markdownTranslateAgent: 'google'
        }),
        getAgentEnvResolvers: () => undefined,
        onProgress: () => undefined,
        googleFetch: fetchMock,
        googleChunkDelayMs: 0
      }
    )

    cancelMarkdownTranslate('g-cancel')
    const result = await pending
    expect(result.outcome).toEqual({ status: 'canceled' })
    expect(result.markdown).toBeUndefined()
  })
})
