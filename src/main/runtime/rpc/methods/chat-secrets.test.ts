import { afterEach, expect, it, vi } from 'vitest'
import { setChatSecretService } from '../../../chat-secrets/chat-secret-registry'
import type { ChatSecretService } from '../../../chat-secrets/chat-secret-service'
import type { RpcContext } from '../core'
import { CHAT_SECRET_METHODS } from './chat-secrets'

afterEach(() => setChatSecretService(null))

type Handler = (params: unknown, context: unknown) => unknown

const call = (name: string, caller: Partial<RpcContext>, params: unknown) => {
  const method = CHAT_SECRET_METHODS.find((entry) => entry.name === name)!
  const context = { runtime: { ensureStructuredAgentSessionHost: async () => {} }, ...caller }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the handler reads only the context members built above.
  const handler = method.handler as Handler
  return Promise.resolve(handler(params, context))
}

it('lets no agent allow its own key, and hands values to nothing but the local CLI', async () => {
  const decide = vi.fn()
  const resolve = vi.fn()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a refused call reaches no other member.
  setChatSecretService({ decide, resolve } as unknown as ChatSecretService)
  const agents: Partial<RpcContext>[] = [
    { caller: { kind: 'local-cli' } },
    { caller: { kind: 'paired-device', deviceId: 'd', agent: true } },
    { caller: { kind: 'paired-device', deviceId: 'phone' }, clientKind: 'mobile' }
  ]
  for (const agent of agents) {
    await expect(
      call('chatSecrets.decide', agent, { sessionId: 's', requestId: 'r', allow: true })
    ).rejects.toThrow('forbidden')
  }
  const others: Partial<RpcContext>[] = [
    { caller: { kind: 'desktop' } },
    { caller: { kind: 'paired-device', deviceId: 'd' } },
    { caller: { kind: 'local-cli' }, plugin: { key: 'p', name: 'p' } }
  ]
  for (const other of others) {
    await expect(
      call('chatSecrets.resolve', other, { token: 't', names: ['A'], command: 'c' })
    ).resolves.toMatchObject({ ok: false, code: 'access_denied' })
  }
  expect(decide).not.toHaveBeenCalled()
  expect(resolve).not.toHaveBeenCalled()
})

it('takes a stored, deleted or allowed key only from this computer’s app window', async () => {
  const store = vi.fn()
  const remove = vi.fn()
  const decide = vi.fn()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a refused call reaches no other member.
  setChatSecretService({ store, delete: remove, decide } as unknown as ChatSecretService)
  const callers: Partial<RpcContext>[] = [
    { caller: { kind: 'paired-device', deviceId: 'd' } },
    { caller: { kind: 'desktop' }, plugin: { key: 'p', name: 'p' } },
    {}
  ]
  for (const method of ['chatSecrets.store', 'chatSecrets.delete', 'chatSecrets.decide']) {
    for (const caller of callers) {
      await expect(call(method, caller, {})).rejects.toThrow('forbidden')
    }
  }
  expect([store, remove, decide].flatMap((spy) => spy.mock.calls)).toEqual([])
})

it('offers keeping only to the caller that may store', async () => {
  const support = vi.fn(async () => ({ ok: true, weakerProtection: false }))
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: support reaches no other member.
  setChatSecretService({ support } as unknown as ChatSecretService)

  await expect(
    call(
      'chatSecrets.support',
      { caller: { kind: 'paired-device', deviceId: 'd' } },
      { sessionId: 's' }
    )
  ).resolves.toMatchObject({ ok: false, code: 'unsupported_remote' })
  expect(support).not.toHaveBeenCalled()
  await expect(
    call('chatSecrets.support', { caller: { kind: 'desktop' } }, { sessionId: 's' })
  ).resolves.toMatchObject({ ok: true })
})
