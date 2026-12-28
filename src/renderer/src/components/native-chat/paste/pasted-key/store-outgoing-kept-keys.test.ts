import { beforeEach, expect, it, vi } from 'vitest'
import { keepPastedKey } from './kept-pasted-keys'
import { maskPastedKeys, pendingPastedKeys } from './pasted-key-tokens'
import { storeSentKeptKeys } from './store-outgoing-kept-keys'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/runtime/rpc/calls/runtime-rpc-call', () => ({ callRuntimeRpc: rpc }))

const VALUE = `sk-proj-${'a'.repeat(40)}`
const chat = { sessionId: 'chat', runtimeEnvironmentId: null }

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
