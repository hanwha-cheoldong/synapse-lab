import { chmod, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SecretStore } from '../../shared/secure-storage/secret-store'
import { ChatSecretService, type ChatSecretChat } from './chat-secret-service'
import { createTestSecretStore } from './chat-secret-test-store.test-fixture'
import { ChatSecretVault } from './chat-secret-vault'
import { withChatSecretNote } from './chat-secret-message-note'
import { setChatSecretService } from './chat-secret-registry'

const VALUE = 'sk-fake-0123456789abcdef'
const DAY = 24 * 60 * 60_000
const chat = (chatId: string, over: Partial<ChatSecretChat> = {}): ChatSecretChat => ({
  chatId,
  agent: 'claude',
  executionHostId: 'local',
  wslDistro: null,
  ...over
})

let dir: string
let now: number
let store: SecretStore
// `a2` is chat `a` after /clear; `worker` is a worker chat `a` started.
let chats: Map<string, ChatSecretChat>
const services: ChatSecretService[] = []

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'chat-secrets-'))
  now = 1_000_000
  store = createTestSecretStore()
  chats = new Map([
    ['a', chat('a')],
    ['a2', chat('a')],
    ['b', chat('b')],
    ['worker', chat('worker')]
  ])
})

afterEach(async () => {
  services.splice(0).forEach((service) => service.stop())
  await chmod(join(dir, 'vault'), 0o700).catch(() => {})
  await rm(dir, { recursive: true, force: true })
})

/** A fresh one stands for the app after a restart: same files, same OS key. */
function start(approvalWaitMs = 5_000, secretStore = store): ChatSecretService {
  const service = new ChatSecretService({
    vault: new ChatSecretVault(
      join(dir, 'vault', 'vault.json'),
      () => secretStore,
      () => now
    ),
    chatOf: (sessionId) => chats.get(sessionId) ?? null,
    liveChats: () => ({
      sessionIds: new Set(chats.keys()),
      chatIds: new Set([...chats.values()].map((entry) => entry.chatId))
    }),
    platform: 'darwin',
    now: () => now,
    approvalWaitMs,
    warn: () => {}
  })
  services.push(service)
  return service
}

const save = (service: ChatSecretService, over: { messageId?: string; value?: string } = {}) =>
  service.store({
    sessionId: 'a',
    ...(over.messageId ? { messageId: over.messageId } : {}),
    secrets: [{ name: 'API_KEY', value: over.value ?? VALUE }],
    replace: true
  })

const runWithKey = (service: ChatSecretService, token: string) =>
  service.resolve({ token, names: ['API_KEY'], command: 'run' })

/** Runs a use and answers the card it raises. */
async function answer(service: ChatSecretService, token: string, allow: boolean) {
  const result = runWithKey(service, token)
  const request = await waitForRequest(service)
  service.decide('a', request.requestId, allow)
  return result
}

function waitForRequest(service: ChatSecretService) {
  return vi.waitFor(() => {
    const [request] = service.approvalRequests('a')
    if (!request) {
      throw new Error('no approval request')
    }
    return request
  })
}

const given = { ok: true, env: { API_KEY: VALUE } }
const code = (code: string) => expect.objectContaining({ ok: false, code })

it('keeps only sealed bytes and token hashes on disk', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  const file = await readFile(join(dir, 'vault', 'vault.json'), 'utf8')
  expect(file).not.toContain(VALUE)
  expect(file).not.toContain(token)
})

it('asks once per value, and again after a replace or a restart', async () => {
  const first = start()
  await save(first)
  const token = (await first.tokenFor('a'))!
  expect(await answer(first, token, true)).toEqual(given)
  expect(await runWithKey(first, token)).toEqual(given)

  // The value and the kept agent's token outlive a restart; the allow does not.
  const second = start()
  expect(await answer(second, token, true)).toEqual(given)

  await save(second, { value: 'sk-fake-replacement' })
  expect(await answer(second, token, false)).toEqual(code('approval_denied'))
})

it('uses no key unanswered, and honours a late allow on the next run', async () => {
  const service = start(20)
  await save(service)
  const token = (await service.tokenFor('a'))!
  expect(await runWithKey(service, token)).toEqual(code('approval_timeout'))
  const [request] = service.approvalRequests('a')
  expect(service.decide('b', request.requestId, true)).toBe(false)
  expect(service.decide('a', request.requestId, true)).toBe(true)
  expect(await runWithKey(service, token)).toEqual(given)
})

it('shares a chat’s key and allow with its subagents and /clear, and no other chat', async () => {
  const service = start()
  await save(service)
  const own = (await service.tokenFor('a'))!
  expect(await answer(service, own, true)).toEqual(given)
  // A subagent runs with its parent's token; a cleared session gets its own.
  expect(await runWithKey(service, own)).toEqual(given)
  expect(await runWithKey(service, (await service.tokenFor('a2'))!)).toEqual(given)
  expect(await runWithKey(service, (await service.tokenFor('b'))!)).toEqual(
    code('secret_not_found')
  )
  expect(await runWithKey(service, (await service.tokenFor('worker'))!)).toEqual(
    code('secret_not_found')
  )
  expect(await runWithKey(service, 'made-up')).toEqual(code('access_denied'))
})

it('expires after a day, and removes what expired while the app was off', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  await answer(service, token, true)
  now += DAY
  expect(await runWithKey(service, token)).toEqual(code('secret_expired'))

  now -= DAY
  await save(service)
  service.stop()
  now += DAY
  await start().sweep()
  const file = JSON.parse(await readFile(join(dir, 'vault', 'vault.json'), 'utf8'))
  expect(file.entries).toEqual([])
})

it('takes a waiting use and the allow with a deleted key', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  const waiting = runWithKey(service, token)
  await waitForRequest(service)
  expect(await service.delete('a', 'API_KEY')).toBe(true)
  expect(await waiting).toEqual(code('secret_not_found'))
  expect(service.approvalRequests('a')).toEqual([])
})

it('removes only a cancelled message’s keys', async () => {
  const service = start()
  await save(service, { messageId: 'queued' })
  await service.store({
    sessionId: 'a',
    messageId: 'sent',
    secrets: [{ name: 'OTHER_KEY', value: VALUE }]
  })
  await service.cancelMessage('a', 'queued')
  expect((await service.list('a')).map((entry) => entry.name)).toEqual(['OTHER_KEY'])
})

it('blocks a chat’s keys before its delete and removes them once it is gone', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  await service.blockChat('a')
  expect(await runWithKey(service, token)).toEqual(code('secret_not_found'))
  await service.unblockChat('a')
  expect(await service.list('a')).toHaveLength(1)

  await service.blockChat('a')
  chats.delete('a')
  chats.delete('a2')
  await service.sweep()
  const file = JSON.parse(await readFile(join(dir, 'vault', 'vault.json'), 'utf8'))
  expect(file.entries).toEqual([])
  expect(await runWithKey(service, token)).toEqual(code('access_denied'))
})

it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
  'fails loudly when a change cannot be saved, and keeps a cancelled key unusable',
  async () => {
    const service = start()
    await save(service, { messageId: 'queued' })
    const token = (await service.tokenFor('a'))!
    // The writer restores its own folder mode, so make the folder's parent the obstacle.
    const vault = join(dir, 'vault', 'vault.json')
    await rm(vault)
    await chmod(dir, 0o700)
    const { mkdir } = await import('node:fs/promises')
    await mkdir(join(vault, 'blocked'), { recursive: true })
    await expect(service.blockChat('a')).rejects.toThrow()
    await service.cancelMessage('a', 'queued')
    expect(await runWithKey(service, token)).toEqual(code('secret_not_found'))
    expect(await save(service)).toEqual(code('storage_failed'))
  }
)

it.each([
  ['another agent', { agent: 'codex' }, 'unsupported_agent'],
  ['an SSH chat', { executionHostId: 'ssh:box' }, 'unsupported_ssh'],
  ['a WSL chat', { wslDistro: 'Ubuntu' }, 'unsupported_wsl']
])('stores and uses nothing for %s', async (_label, over, refused) => {
  chats.set('a', chat('a', over))
  const service = start()
  expect(await save(service)).toEqual(code(refused))
  expect(await service.tokenFor('a')).toBeNull()
})

it('stores nothing where the value could only be kept readable', async () => {
  const service = start(20, createTestSecretStore({ kind: 'none', reason: 'basic_text' }))
  expect(await save(service)).toEqual(code('secure_storage_unavailable'))
  await expect(readFile(join(dir, 'vault', 'vault.json'), 'utf8')).rejects.toThrow()
})

it('puts the usage note only in front of a message naming a kept key, merged into its words', async () => {
  const service = start()
  await save(service)
  setChatSecretService(service)
  const say = (text: string) => {
    const body = {
      kind: 'message' as const,
      role: 'user' as const,
      blocks: [{ type: 'text' as const, text }]
    }
    return Promise.resolve(withChatSecretNote('a', body, body)).then((sent) => sent.blocks)
  }

  expect(await say('call it with API_KEY')).toEqual([
    { type: 'text', text: expect.stringMatching(/secret run[\s\S]*call it with API_KEY$/) }
  ])
  expect(await say('call it with OTHER_API_KEY')).toEqual([
    { type: 'text', text: 'call it with OTHER_API_KEY' }
  ])
  expect(await say('/review API_KEY')).toEqual([{ type: 'text', text: '/review API_KEY' }])
  setChatSecretService(null)
})

it('shows every distinct command waiting on one allow', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  const use = (command: string) => service.resolve({ token, names: ['API_KEY'], command })
  const waiting = [use('first'), use('second'), use('first')]

  const request = await vi.waitFor(() => {
    const [open] = service.approvalRequests('a')
    expect(open?.commands).toEqual(['first', 'second'])
    return open
  })
  service.decide('a', request.requestId, true)
  expect(await Promise.all(waiting)).toEqual([given, given, given])
})
