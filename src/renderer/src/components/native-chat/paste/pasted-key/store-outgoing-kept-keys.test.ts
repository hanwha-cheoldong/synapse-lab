import { beforeEach, expect, it, vi } from 'vitest'
import { keepPastedKey } from './kept-pasted-keys'
import { maskPastedKeys, pendingPastedKeys } from './pasted-key-tokens'
import { storeQueuedEditKeptKeys, storeSentKeptKeys } from './store-outgoing-kept-keys'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/runtime/rpc/calls/runtime-rpc-call', () => ({ callRuntimeRpc: rpc }))

const VALUE = `sk-proj-${'a'.repeat(40)}`
const chat = { sessionId: 'chat', runtimeEnvironmentId: null }
const queued = { sessionId: 'chat', messageId: 'queued-message' }

function keptMessage(): string {
  const text = `use ${maskPastedKeys(VALUE)} now`
  keepPastedKey(pendingPastedKeys(text)[0].id, { name: 'OPENAI_API_KEY', replace: false })
  return text
}

beforeEach(() => rpc.mockReset())

it('sends the name, never the value, under the id the key was stored with', async () => {
  rpc.mockResolvedValue({ ok: true, stored: [], weakerProtection: false, guidance: '' })

  const sent = await storeSentKeptKeys(keptMessage(), chat)

  expect(sent).toEqual({
    text: 'use OPENAI_API_KEY now',
    intent: { clientMessageId: rpc.mock.calls[0][2].messageId }
  })
})

it('gives no text to send when the host refuses to store', async () => {
  rpc.mockResolvedValue({ ok: false, code: 'secure_storage_unavailable', message: '' })

  const sent = await storeSentKeptKeys(keptMessage(), chat)

  expect(sent).toEqual({ notice: expect.any(String) })
})

it('stores a queued edit’s key under that message and saves only the name', async () => {
  rpc.mockResolvedValue({ ok: true, stored: [], weakerProtection: false, guidance: '' })
  const input = { text: keptMessage() }

  const saved = await storeQueuedEditKeptKeys(input, { kind: 'local' }, queued)

  expect(saved).toBe(true)
  expect(input.text).toBe('use OPENAI_API_KEY now')
  expect(rpc.mock.calls[0][2]).toMatchObject({ sessionId: 'chat', messageId: 'queued-message' })
})

it('does not save a queued edit whose key could not be stored', async () => {
  rpc.mockResolvedValue({ ok: false, code: 'storage_failed', message: '' })
  const text = keptMessage()
  const input = { text }

  const saved = await storeQueuedEditKeptKeys(input, { kind: 'local' }, queued)

  expect(saved).toBe(false)
  expect(input.text).toBe(text)
})

it('never overwrites a kept key the person did not mark to replace', async () => {
  const text = `${maskPastedKeys(VALUE)} and ${maskPastedKeys(`sk-proj-${'b'.repeat(40)}`)}`
  const [first, second] = pendingPastedKeys(text)
  keepPastedKey(first.id, { name: 'OPENAI_API_KEY', replace: true })
  keepPastedKey(second.id, { name: 'OTHER_API_KEY', replace: false })
  rpc.mockResolvedValue({ secrets: [{ name: 'OTHER_API_KEY', expiresAt: 0, allowed: false }] })

  const sent = await storeSentKeptKeys(text, chat)

  expect(sent).toEqual({ notice: expect.any(String) })
  expect(rpc.mock.calls.map((call) => call[1])).toEqual(['chatSecrets.list'])
})

it('stores once when send is pressed again while the first is storing', async () => {
  rpc.mockResolvedValue({ ok: true, stored: [], weakerProtection: false, guidance: '' })
  const text = keptMessage()

  const [, again] = await Promise.all([
    storeSentKeptKeys(text, chat),
    storeSentKeptKeys(text, chat)
  ])

  expect(again).toEqual({ notice: expect.any(String) })
  expect(rpc).toHaveBeenCalledTimes(1)
})

it('never sends a value to a remote server', async () => {
  const sent = await storeSentKeptKeys(keptMessage(), {
    sessionId: 'chat',
    runtimeEnvironmentId: 'server'
  })

  expect(sent).toEqual({ notice: expect.any(String) })
  expect(rpc).not.toHaveBeenCalled()
})
