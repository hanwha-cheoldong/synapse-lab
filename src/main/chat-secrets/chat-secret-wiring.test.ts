// Each place outside the key service that a chat key's safety depends on.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { AgentSessionRecord } from '../../shared/agent-session/lifecycle/agent-session-record'
import { agentSessionAccountHome } from '../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { agentSessionRecordFixture } from '../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { setSecretStore } from '../../shared/secure-storage/secret-store'
import { CLAUDE_STRUCTURED_AGENT } from '../claude/structured/claude-structured-agent-definition'
import { INHERITED_ORCA_IDENTITY_ENV_KEYS } from '../pty/host-env/inherited-orca-identity-env'
import { sharedToolProcessSessionEnv } from '../runtime/agent-session/environment/shared-tool-process-session-env'
import {
  composeStructuredLaunch,
  type StructuredAgentLaunchSources
} from '../runtime/agent-session/launch/structured-agent-launch-composition'
import type { RpcContext } from '../runtime/rpc/core'
import { STRUCTURED_AGENT_SESSION_QUEUED_METHODS } from '../runtime/rpc/methods/structured-sessions/conversation/structured-agent-session-queued-methods'
import { getChatSecretService, setChatSecretService } from './chat-secret-registry'
import type { ChatSecretService } from './chat-secret-service'
import { createTestSecretStore } from './chat-secret-test-store.test-fixture'
import { installChatSecrets } from './install-chat-secrets'

vi.mock(
  '../runtime/rpc/methods/structured-sessions/creation/structured-agent-session-gate',
  () => ({
    requireStructuredSessionHost: () => ({
      queued: {
        queuedMessageDelete: async () => ({ ok: true, value: { deleted: true } })
      }
    }),
    requireStructuredCleanupHost: () => null,
    structuredCallerFor: () => ({}),
    structuredSendCallerFor: () => ({})
  })
)

let folder = ''
afterEach(async () => {
  getChatSecretService()?.stop()
  setChatSecretService(null)
  if (folder) {
    await rm(folder, { recursive: true, force: true })
  }
})

it('cancels a message’s keys when its queued card is deleted', async () => {
  const cancelMessage = vi.fn(async () => {})
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the handler and cleanup call nothing else.
  setChatSecretService({ cancelMessage, stop: () => {} } as unknown as ChatSecretService)
  const method = STRUCTURED_AGENT_SESSION_QUEUED_METHODS.find(
    (entry) => entry.name === 'agentSession.queuedMessageDelete'
  )!
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the gate is mocked, so no context member is read.
  const handler = method.handler as (params: unknown, context: RpcContext) => Promise<unknown>
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: as above.
  await handler({ envelope: { sessionId: 's' }, messageId: 'm' }, {} as unknown as RpcContext)
  expect(cancelMessage).toHaveBeenCalledWith('s', 'm')
})

it('passes a chat’s key token to no shared tool process and no terminal pane', () => {
  const env = sharedToolProcessSessionEnv({ ORCA_CHAT_SECRET_TOKEN: 'own' }, 'tool')
  expect(env.tools.ORCA_CHAT_SECRET_TOKEN).toBeNull()
  expect(INHERITED_ORCA_IDENTITY_ENV_KEYS).toContain('ORCA_CHAT_SECRET_TOKEN')
})

it('keeps a key usable by the chat’s agent after /clear, and by no other chat’s', async () => {
  folder = await mkdtemp(join(tmpdir(), 'chat-secret-install-'))
  setSecretStore(createTestSecretStore())
  const first = '11111111-1111-4111-8111-111111111111'
  const cleared = '22222222-2222-4222-8222-222222222222'
  const other = '33333333-3333-4333-8333-333333333333'
  const record = (sessionId: string, pid: number | null) =>
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: installChatSecrets reads only these record members.
    ({
      sessionId,
      provider: 'claude',
      location: { executionHostId: 'local', wslDistro: null },
      lease: {
        claimStatus: pid === null ? 'released' : 'live',
        ownerProcess: pid === null ? null : { pid, processStartTimeMs: 10_000 }
      }
    }) as unknown as AgentSessionRecord
  const records = [record(first, null), record(cleared, 100), record(other, 200)]
  let callerPid = 100
  await installChatSecrets(
    folder,
    {
      latestClearedFrom: (id) => (id === cleared ? first : null),
      listRecords: () => records,
      readOnly: false,
      getRecord: (id) => records.find((entry) => entry.sessionId === id),
      listHeldSessionIds: () => records.map((entry) => entry.sessionId)
    },
    {
      platform: 'darwin',
      callerProof: {
        available: async () => true,
        chains: async () => [[{ pid: callerPid, startSec: 10 }]]
      }
    }
  )
  const service = getChatSecretService()!
  await service.store({ sessionId: first, secrets: [{ name: 'API_KEY', value: 'sk-fake' }] })
  const token = (await service.tokenFor(cleared))!
  const use = () =>
    service.resolve({ token, names: ['API_KEY'], command: 'run', callerSocket: () => 7 })
  const pending = use()
  const request = await vi.waitFor(() => {
    const [waiting] = service.approvalRequests(cleared)
    if (!waiting) {
      throw new Error('no approval request')
    }
    return waiting
  })
  service.decide(cleared, request.requestId, true)
  expect(await pending).toEqual({ ok: true, env: { API_KEY: 'sk-fake' } })
  callerPid = 200
  expect(await use()).toMatchObject({ ok: false, code: 'access_denied' })
})

it('gives a starting chat its key token, and a read-only one none', async () => {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a launch asks only for the token.
  setChatSecretService({
    tokenFor: async () => 'chat-token',
    stop: () => {}
  } as unknown as ChatSecretService)
  const record = {
    ...agentSessionRecordFixture(),
    provider: 'claude' as const,
    providerHandleChain: [],
    accountHome: agentSessionAccountHome(CLAUDE_STRUCTURED_AGENT, '/homes/claude')
  }
  const identity = {
    sessionId: record.sessionId,
    workspaceId: record.location.workspaceId,
    hostId: record.location.executionHostId,
    agent: 'claude' as const,
    providerHandle: null
  }
  const tokenAtLaunch = async (overrides: Partial<StructuredAgentLaunchSources>) => {
    const sources: StructuredAgentLaunchSources = {
      store: {
        selectWritableRecord: () => ({ kind: 'writable', record }),
        requireWritableRecord: () => record,
        pinLaunchDirectory: async () => record
      },
      resolveWorkspacePath: async () => '/workspace',
      resolveBaseEnvironment: async () => ({ PATH: '/usr/bin' }),
      resolveAgentEnvironment: async () => ({ PATH: '/usr/bin' }),
      ...overrides
    }
    const launch = await composeStructuredLaunch(CLAUDE_STRUCTURED_AGENT, sources, async () => ({
      launch: {},
      env: { PATH: '/usr/bin' },
      inheritedEnvToDelete: []
    }))({ identity, spawnToken: 'spawn' })
    return launch.env.ORCA_CHAT_SECRET_TOKEN
  }
  expect(await tokenAtLaunch({})).toBe('chat-token')
  expect(await tokenAtLaunch({ readOnlySession: () => 'reply-only' })).toBeUndefined()
})
