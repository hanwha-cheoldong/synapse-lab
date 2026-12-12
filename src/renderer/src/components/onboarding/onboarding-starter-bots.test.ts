import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'

const {
  createBotMock,
  readBotsEnabledMock,
  readHostBotsMock,
  refreshBotHostMock,
  updateBotMock,
  installMobileBotsMock,
  readMobileBotInstallMock,
  callBotGroupRpcMock,
  readBotGroupsOnHostMock,
  refreshBotHostGroupsMock
} = vi.hoisted(() => ({
  createBotMock: vi.fn(),
  readBotsEnabledMock: vi.fn(() => true),
  readHostBotsMock: vi.fn((): Bot[] => []),
  refreshBotHostMock: vi.fn(async () => undefined),
  updateBotMock: vi.fn(async () => undefined),
  installMobileBotsMock: vi.fn(async () => undefined),
  readMobileBotInstallMock: vi.fn(
    (): {
      runningHostId: null
      outcomes: Record<string, Record<string, { status: string }>>
      unusableBots: Set<string>
    } => ({
      runningHostId: null,
      outcomes: {},
      unusableBots: new Set<string>()
    })
  ),
  callBotGroupRpcMock: vi.fn(async () => ({ group: {} })),
  readBotGroupsOnHostMock: vi.fn((): { members: { botId: string }[]; name: string }[] => []),
  refreshBotHostGroupsMock: vi.fn(async () => undefined)
}))

vi.mock('@/lib/bot-catalog', () => ({
  createBot: createBotMock,
  readBotsEnabled: readBotsEnabledMock,
  readHostBots: readHostBotsMock,
  refreshBotHost: refreshBotHostMock,
  updateBot: updateBotMock
}))

vi.mock('../feature-wall/setup/mobile-bots/mobile-bot-setup-install', () => ({
  installMobileBots: installMobileBotsMock,
  readMobileBotInstall: readMobileBotInstallMock
}))

vi.mock('@/lib/bot-group-rpc', () => ({ callBotGroupRpc: callBotGroupRpcMock }))
vi.mock('@/lib/bot-group-catalog-snapshot', () => ({
  readBotGroupsOnHost: readBotGroupsOnHostMock
}))
vi.mock('@/lib/bot-group-list', () => ({ refreshBotHostGroups: refreshBotHostGroupsMock }))

vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => ({
      mobileBotSetup: null,
      setMobileBotSetup: vi.fn()
    })
  }
}))

import {
  createOnboardingStarterBots,
  resolveStarterBotDefaultAgent
} from './onboarding-starter-bots'

function makeBot(id: string, templateId: string, agent: Bot['agent'] = 'claude'): Bot {
  return {
    id,
    name: templateId,
    hostId: LOCAL_EXECUTION_HOST_ID,
    folder: id,
    folderWorkspaceId: `fw-${id}`,
    agent,
    avatar: null,
    paused: false,
    templateId,
    members: [],
    notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
    slack: null,
    linear: null,
    github: null,
    chatSessionId: null,
    createdAt: 1,
    updatedAt: 1
  }
}

describe('onboarding starter bots', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    readHostBotsMock.mockReturnValue([])
    readMobileBotInstallMock.mockReturnValue({
      runningHostId: null,
      outcomes: {},
      unusableBots: new Set()
    })
    readBotGroupsOnHostMock.mockReturnValue([])
  })

  it('picks preferred ready agent, falls back by priority, and defaults to claude when none are ready', () => {
    expect(resolveStarterBotDefaultAgent(['claude', 'codex'], 'codex')).toBe('codex')
    expect(resolveStarterBotDefaultAgent(['codex'], 'aider')).toBe('codex')
    expect(resolveStarterBotDefaultAgent([], 'aider')).toBe('claude')
  })

  it('passes per-bot agents on retry while keeping already-created bots', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning', 'claude'),
      makeBot('bot-and', 'android-dev', 'codex')
    ])

    await createOnboardingStarterBots(['android-dev', 'ios-dev'], {
      'product-planning': 'pi',
      'android-dev': 'pi',
      'ios-dev': 'grok',
      'mobile-web-dev': 'codex'
    })

    // product-planning already exists, so it is not re-created.
    expect(createBotMock).not.toHaveBeenCalled()
    expect(installMobileBotsMock).toHaveBeenCalledWith({
      hostId: LOCAL_EXECUTION_HOST_ID,
      kinds: ['android-dev', 'ios-dev'],
      designations: {},
      agentSetup: { agent: 'pi' },
      agentSetupByKind: {
        'android-dev': { agent: 'pi' },
        'ios-dev': { agent: 'grok' }
      }
    })
  })

  it('creates one group for the planning bot and selected existing development bots', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev')
    ])

    await createOnboardingStarterBots(['android-dev'], {
      'product-planning': 'claude',
      'android-dev': 'claude',
      'ios-dev': 'claude',
      'mobile-web-dev': 'claude'
    })

    expect(callBotGroupRpcMock).toHaveBeenCalledWith(
      { hostId: LOCAL_EXECUTION_HOST_ID },
      'bots.groups.create',
      { name: 'Mobile Team', botIds: ['bot-plan', 'bot-and'] }
    )
  })

  it('does not create a group when grouping is disabled or an exact group already exists', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev')
    ])
    const agents = {
      'product-planning': 'claude',
      'android-dev': 'claude',
      'ios-dev': 'claude',
      'mobile-web-dev': 'claude'
    } as const

    await createOnboardingStarterBots(['android-dev'], agents, { createGroup: false })
    expect(callBotGroupRpcMock).not.toHaveBeenCalled()

    readBotGroupsOnHostMock.mockReturnValue([
      { members: [{ botId: 'bot-plan' }, { botId: 'bot-and' }], name: 'Existing' }
    ])
    await createOnboardingStarterBots(['android-dev'], agents)
    expect(callBotGroupRpcMock).not.toHaveBeenCalled()
  })
})
