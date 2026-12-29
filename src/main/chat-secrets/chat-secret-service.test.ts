import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SecretStore } from '../../shared/secure-storage/secret-store'
import { ChatSecretCancellations } from './chat-secret-cancellations'
import type { CallerStamp } from './chat-secret-caller-proof'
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
// Each chat's agent is one process; the socket peer's parents say which one is asking.
const AGENT_PIDS: Record<string, number> = { a: 100, b: 200, worker: 300 }
let callerParents: CallerStamp[][]
const calledBy = (pid: number): CallerStamp[][] => [
  [
    { pid: 9_999, startSec: 50 },
    { pid, startSec: 10 },
    { pid: 1_000, startSec: 1 }
  ]
]
const services: ChatSecretService[] = []

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'chat-secrets-'))
  now = 1_000_000
  store = createTestSecretStore()
  callerParents = calledBy(100)
  chats = new Map([
    ['a', chat('a')],
    ['a2', chat('a')],
    ['b', chat('b')],
    ['worker', chat('worker')]
  ])
})

afterEach(async () => {
  services.splice(0).forEach((service) => service.stop())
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
    agentProcesses: (chatId) => [{ pid: AGENT_PIDS[chatId], processStartTimeMs: 10_000 }],
    callerProof: { available: async () => true, chains: async () => callerParents },
    cancellations: new ChatSecretCancellations(join(dir, 'vault', 'cancelled.json'), () => now),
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
  service.resolve({ token, names: ['API_KEY'], command: 'run', callerSocket: () => 7 })

/** The same use, asked by the agent of `chatId`. */
const runAs = (service: ChatSecretService, chatId: string, token: string) => {
  callerParents = calledBy(AGENT_PIDS[chatId])
  return runWithKey(service, token)
}

const vaultFile = () => join(dir, 'vault', 'vault.json')
const storedEntries = async () => JSON.parse(await readFile(vaultFile(), 'utf8')).entries
/** Makes every read and write of the key file fail until restored. */
const breakVault = async () => {
  const bytes = await readFile(vaultFile(), 'utf8')
  await rm(vaultFile())
  await mkdir(join(vaultFile(), 'blocked'), { recursive: true })
  return async () => {
    await rm(vaultFile(), { recursive: true })
    await writeFile(vaultFile(), bytes)
  }
}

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
  const token = (await service.tokenFor('a'))!
  await save(service)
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
  expect(await runAs(service, 'b', (await service.tokenFor('b'))!)).toEqual(
    code('secret_not_found')
  )
  expect(await runAs(service, 'worker', (await service.tokenFor('worker'))!)).toEqual(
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
  service.unblockChat('a')
  expect(await service.list('a')).toHaveLength(1)

  await service.blockChat('a')
  chats.delete('a')
  chats.delete('a2')
  await service.sweep()
  const file = JSON.parse(await readFile(join(dir, 'vault', 'vault.json'), 'utf8'))
  expect(file.entries).toEqual([])
  expect(await runWithKey(service, token)).toEqual(code('access_denied'))
})

it('refuses another chat’s agent that holds this chat’s token, and raises no card', async () => {
  const service = start()
  await save(service)
  const token = (await service.tokenFor('a'))!
  expect(await answer(service, token, true)).toEqual(given)
  expect(await runAs(service, 'b', token)).toEqual(code('access_denied'))
  callerParents = []
  expect(await runWithKey(service, token)).toEqual(code('access_denied'))
  expect(service.approvalRequests('a')).toEqual([])
  expect(await service.resolve({ token, names: ['API_KEY'], command: 'run' })).toEqual(
    code('access_denied')
  )
})

it('lets a chat be deleted when the key file can’t be read, and erases its keys later', async () => {
  await save(start())
  const restore = await breakVault()
  const service = start()
  await service.blockChat('a')
  chats.delete('a')
  chats.delete('a2')
  expect(await service.chatDeleted('a')).toBe(false)
  await restore()
  await service.sweep()
  expect(await storedEntries()).toEqual([])
})

it('keeps a blocked chat’s keys through a sweep while its delete can still be refused', async () => {
  const service = start()
  await save(service)
  await service.blockChat('a')
  await service.sweep()
  service.unblockChat('a')
  expect(await service.list('a')).toHaveLength(1)
})

it('keeps a cancelled message’s key unusable across a restart while it can’t be removed', async () => {
  const first = start()
  await save(first, { messageId: 'queued' })
  const restore = await breakVault()
  await start().cancelMessage('a', 'queued')
  await restore()
  const second = start()
  expect(await second.list('a')).toEqual([])
  await second.sweep()
  expect(await storedEntries()).toEqual([])
})

it('removes a key whose store was still running when its message was cancelled', async () => {
  const service = start()
  const storing = save(service, { messageId: 'queued' })
  await service.cancelMessage('a', 'queued')
  await storing
  await service.sweep()
  expect(await storedEntries()).toEqual([])
})

it('takes no key for a chat being deleted, and takes it again after a refusal', async () => {
  const service = start()
  await service.blockChat('a')
  expect(await save(service)).toEqual(code('access_denied'))
  service.unblockChat('a')
  expect(await save(service)).toMatchObject({ ok: true })
  expect(await service.list('a')).toHaveLength(1)
})

it('keeps nothing from a store still sealing when its chat is deleted', async () => {
  const sealing = Promise.withResolvers<void>()
  const sealed = Promise.withResolvers<void>()
  const service = start(20, {
    ...store,
    encryptStringAsync: async (plain: string) => {
      sealing.resolve()
      await sealed.promise
      return store.encryptString(plain)
    }
  })
  const storing = save(service)
  await sealing.promise
  chats.delete('a')
  chats.delete('a2')
  await service.chatDeleted('a')
  sealed.resolve()
  expect(await storing).toMatchObject({ ok: false })
  await expect(readFile(vaultFile(), 'utf8')).rejects.toThrow()
})

it('opens a sealed value only for the chat it was stored in', async () => {
  const service = start()
  await save(service)
  const file = JSON.parse(await readFile(vaultFile(), 'utf8'))
  file.entries[0].chatId = 'b'
  await writeFile(vaultFile(), JSON.stringify(file))
  const moved = start()
  const token = (await moved.tokenFor('b'))!
  callerParents = calledBy(200)
  const result = moved.resolve({
    token,
    names: ['API_KEY'],
    command: 'run',
    callerSocket: () => 7
  })
  const request = await vi.waitFor(() => {
    const [waiting] = moved.approvalRequests('b')
    if (!waiting) {
      throw new Error('no approval request')
    }
    return waiting
  })
  moved.decide('b', request.requestId, true)
  expect(await result).toEqual(code('storage_failed'))
})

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
  const use = (command: string) =>
    service.resolve({ token, names: ['API_KEY'], command, callerSocket: () => 7 })
  const waiting = [use('first'), use('second'), use('first')]

  const request = await vi.waitFor(() => {
    const [open] = service.approvalRequests('a')
    expect(open?.commands).toEqual(['first', 'second'])
    return open
  })
  service.decide('a', request.requestId, true)
  expect(await Promise.all(waiting)).toEqual([given, given, given])
})

it('reports keys left behind only for a chat that stored one, while the file is unreadable', async () => {
  await save(start())
  const restore = await breakVault()
  const restarted = start()

  expect(await restarted.chatDeleted('b')).toBe(true)
  expect(await restarted.chatDeleted('a')).toBe(false)
  await restore()
})
