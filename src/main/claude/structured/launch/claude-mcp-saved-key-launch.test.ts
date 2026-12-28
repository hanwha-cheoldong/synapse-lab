import { afterEach, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  agentSessionLeaseFixture,
  agentSessionRecordFixture
} from '../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { SessionMcpTools } from '../../../mcp-servers/session-mcp-tools'
import { createClaudeCliFlagSupport } from '../../cli-capabilities/claude-cli-flag-support'
import { resolveClaudeLaunchPartFixture } from './claude-structured-launch-part.test-fixture'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

const FAKE_ENV_VALUE = 'fake-env-value-000'

async function tools(): Promise<SessionMcpTools> {
  return SessionMcpTools.for(
    { grant: async () => ({ origin: 'http://127.0.0.1:1', token: 'relay-token' }) },
    { bot: null, agent: 'claude' },
    {
      host: {
        folder: '/fake-host-list',
        servers: [
          { name: 'with-env', command: 'run', args: [], env: { API_KEY: FAKE_ENV_VALUE } },
          {
            name: 'with-headers',
            url: 'https://example.invalid/mcp',
            transport: 'http',
            credential: 'cred-1'
          },
          { name: 'plain', command: 'run', args: [] }
        ],
        keyed: ['with-env', 'with-headers']
      }
    }
  )
}

/** A new chat's launch against a CLI that answers `--version` with `answers`, one per probe. */
function chatStarter(answers: (string | null)[]) {
  const cliFlags = createClaudeCliFlagSupport({
    probe: vi.fn(async () => answers.shift() ?? null),
    keyOf: async () => 'stub-claude',
    budgetMs: 1_000,
    now: () => performance.now()
  })
  const cwd = mkdtempSync(join(tmpdir(), 'claude-saved-key-'))
  roots.push(cwd)
  const record = {
    ...agentSessionRecordFixture(agentSessionLeaseFixture()),
    provider: 'claude',
    providerHandleChain: [],
    accountHome: { variable: 'CLAUDE_CONFIG_DIR', path: join(cwd, 'claude-home') }
  }
  return async () => {
    const { launch } = await resolveClaudeLaunchPartFixture(
      record,
      { cwd, providerHandle: null, tools: await tools() },
      { cliFlags }
    )
    return launch
  }
}

const served = (launch: Awaited<ReturnType<ReturnType<typeof chatStarter>>>) =>
  Object.keys(launch.options.mcpServers ?? {}).sort()

it('gives a supported CLI every server, with nothing to say', async () => {
  const launch = await chatStarter(['2.1.326'])()
  expect(served(launch)).toEqual(['plain', 'with-env', 'with-headers'])
  expect(launch.options.mcpServersDelivery).toBe('initialize')
  expect(launch.mcpWithheld).toBeUndefined()
})

it.each([
  ['an older CLI', ['2.1.325', '2.1.325'], { current: '2.1.325' }],
  ['an unreadable version', [null], {}]
])('leaves saved values out for %s, keeping the rest', async (_name, answers, current) => {
  const launch = await chatStarter(answers)()
  expect(served(launch)).toEqual(['plain'])
  expect(launch.mcpWithheld).toEqual({
    servers: ['with-env', 'with-headers'],
    required: '2.1.326',
    ...current
  })
  expect(JSON.stringify(launch)).not.toContain(FAKE_ENV_VALUE)
})

it.each([
  ['a failed check', [null, null, '2.1.326']],
  ['an update the binary key did not show', ['2.1.325', '2.1.325', '2.1.326']]
])('connects in the next chat after %s', async (_name, answers) => {
  const start = chatStarter(answers)
  expect(served(await start())).toEqual(['plain'])
  expect(served(await start())).toEqual(['plain', 'with-env', 'with-headers'])
})
