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
  refreshBotHostGroupsMock,
  setMobileBotSetupMock,
  setCollapsedGroupsMock,
  saveFoldersMock
} = vi.hoisted(() => ({
  createBotMock: vi.fn(),
  readBotsEnabledMock: vi.fn(() => true),
  readHostBotsMock: vi.fn((): Bot[] => []),
  refreshBotHostMock: vi.fn(async () => undefined),
  updateBotMock: vi.fn(async (_bot: Bot, _patch: { sidebarOrder?: number }) => undefined),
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
  readBotGroupsOnHostMock: vi.fn(
    (): { id?: string; members: { botId: string }[]; name: string }[] => []
  ),
  refreshBotHostGroupsMock: vi.fn(async () => undefined),
  setMobileBotSetupMock: vi.fn(),
  setCollapsedGroupsMock: vi.fn(),
  saveFoldersMock: vi.fn()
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
vi.mock('../bots/folders/bot-folder-storage', () => ({ saveFolders: saveFoldersMock }))

vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => ({
      mobileBotSetup: null,
      setMobileBotSetup: setMobileBotSetupMock,
      collapsedGroups: new Set(['kept']),
      setCollapsedGroups: setCollapsedGroupsMock
    })
  }
}))

import type { FolderLayout } from '../bots/folders/bot-sidebar-folders'
import { i18n } from '@/i18n/i18n'
import enLocale from '@/i18n/locales/en.json'
import koLocale from '@/i18n/locales/ko.json'
import {
  createOnboardingStarterBots,
  ensureOnboardingStarterBots,
  ONBOARDING_STARTER_BOT_FOLDER_ID,
  resolveStarterBotDefaultAgent,
  SELECTABLE_STARTER_BOT_TEMPLATES,
  STARTER_BOT_ORDER,
  uniformStarterBotAgents
} from './onboarding-starter-bots'
import { ONBOARDING_STARTER_BOT_FOLDER_ICON } from './onboarding-starter-bot-folder'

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
  let folderLayout: FolderLayout

  beforeEach(() => {
    vi.clearAllMocks()
    folderLayout = { folders: [], loose: [] }
    saveFoldersMock.mockImplementation(async (edit: (layout: FolderLayout) => FolderLayout) => {
      const next = edit(folderLayout)
      if (next === folderLayout) {
        return false
      }
      folderLayout = next
      return true
    })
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
      'ui-ux-design': 'claude',
      'android-dev': 'pi',
      'ios-dev': 'grok',
      'mobile-web-dev': 'codex',
      'server-dev': 'codex'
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

  it('folds only the bots this run made, keeping the folds already saved', async () => {
    const listed = [makeBot('bot-plan', 'product-planning')]
    readHostBotsMock.mockImplementation(() => listed)
    createBotMock.mockImplementation(async () => {
      listed.push(makeBot('bot-srv', 'server-dev'))
    })

    await createOnboardingStarterBots(['server-dev'], uniformStarterBotAgents('claude'))

    expect(setCollapsedGroupsMock).toHaveBeenCalledExactlyOnceWith(
      new Set(['kept', 'lineage:folder:fw-bot-srv'])
    )
  })

  it('orders all 6 starter bots, groups them together, and persists only mobile kinds in mobileBotSetup', async () => {
    const existing = [
      makeBot('bot-srv', 'server-dev'),
      makeBot('bot-mwb', 'mobile-web-dev'),
      makeBot('bot-ios', 'ios-dev'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-uxd', 'ui-ux-design'),
      makeBot('bot-plan', 'product-planning')
    ]
    readHostBotsMock.mockReturnValue(existing)

    expect(STARTER_BOT_ORDER).toEqual([
      'product-planning',
      'ui-ux-design',
      'android-dev',
      'ios-dev',
      'mobile-web-dev',
      'server-dev'
    ])

    await createOnboardingStarterBots(
      SELECTABLE_STARTER_BOT_TEMPLATES,
      uniformStarterBotAgents('claude')
    )

    expect(createBotMock).not.toHaveBeenCalled()
    expect(setMobileBotSetupMock).toHaveBeenCalledWith({
      selection: {
        hostId: LOCAL_EXECUTION_HOST_ID,
        kinds: ['android-dev', 'ios-dev', 'mobile-web-dev']
      },
      designated: {
        [LOCAL_EXECUTION_HOST_ID]: {
          'android-dev': 'bot-and',
          'ios-dev': 'bot-ios',
          'mobile-web-dev': 'bot-mwb'
        }
      }
    })
    expect(callBotGroupRpcMock).toHaveBeenCalledWith(
      { hostId: LOCAL_EXECUTION_HOST_ID },
      'bots.groups.create',
      {
        name: 'Mobile Team',
        botIds: ['bot-plan', 'bot-uxd', 'bot-and', 'bot-ios', 'bot-mwb', 'bot-srv']
      }
    )
  })

  it('creates one starter folder containing all 6 starter bots and the Mobile Team group (TC1)', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-uxd', 'ui-ux-design'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-ios', 'ios-dev'),
      makeBot('bot-mwb', 'mobile-web-dev'),
      makeBot('bot-srv', 'server-dev')
    ])
    callBotGroupRpcMock.mockResolvedValueOnce({ group: { id: 'grp-mobile' } })

    await createOnboardingStarterBots(
      SELECTABLE_STARTER_BOT_TEMPLATES,
      uniformStarterBotAgents('claude')
    )

    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]).toMatchObject({
      id: ONBOARDING_STARTER_BOT_FOLDER_ID,
      name: 'Mobile Development',
      icon: ONBOARDING_STARTER_BOT_FOLDER_ICON,
      keys: [
        `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
        `${LOCAL_EXECUTION_HOST_ID}/bot-uxd`,
        `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
        `${LOCAL_EXECUTION_HOST_ID}/bot-ios`,
        `${LOCAL_EXECUTION_HOST_ID}/bot-mwb`,
        `${LOCAL_EXECUTION_HOST_ID}/bot-srv`,
        `${LOCAL_EXECUTION_HOST_ID}/grp-mobile`
      ]
    })
  })

  it('excludes deselected bots and omits the group when grouping is disabled (TC2)', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-uxd', 'ui-ux-design'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-srv', 'server-dev')
    ])

    await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'), {
      createGroup: false
    })

    expect(callBotGroupRpcMock).not.toHaveBeenCalled()
    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-and`
    ])
  })

  it('creates ui-ux-design and server-dev with their chosen agents and retries only missing bots after partial failure (TC4)', async () => {
    const createdBots: Bot[] = [makeBot('bot-plan', 'product-planning')]
    readHostBotsMock.mockImplementation(() => createdBots)

    createBotMock.mockImplementationOnce(async (_hostId, params) => {
      const bot = makeBot('bot-uxd', 'ui-ux-design', params.agent)
      createdBots.push(bot)
      return bot
    })
    createBotMock.mockRejectedValueOnce(new Error('disk full'))

    const agents = {
      'product-planning': 'claude',
      'ui-ux-design': 'codex',
      'android-dev': 'claude',
      'ios-dev': 'claude',
      'mobile-web-dev': 'claude',
      'server-dev': 'pi'
    } as const

    await expect(
      createOnboardingStarterBots(['ui-ux-design', 'android-dev', 'server-dev'], agents)
    ).rejects.toThrow('disk full')

    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]?.id).toBe(ONBOARDING_STARTER_BOT_FOLDER_ID)
    expect(folderLayout.folders[0]?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-uxd`
    ])

    expect(createBotMock).toHaveBeenCalledTimes(2)
    expect(createBotMock.mock.calls[0]?.[1]).toMatchObject({
      fromTemplate: { id: 'ui-ux-design' },
      agent: 'codex'
    })
    expect(createBotMock.mock.calls[1]?.[1]).toMatchObject({
      fromTemplate: { id: 'server-dev' },
      agent: 'pi'
    })

    createBotMock.mockClear()
    createBotMock.mockImplementationOnce(async (_hostId, params) => {
      const bot = makeBot('bot-srv', 'server-dev', params.agent)
      createdBots.push(bot)
      return bot
    })
    createdBots.push(makeBot('bot-and', 'android-dev', 'claude'))
    callBotGroupRpcMock.mockResolvedValueOnce({ group: { id: 'grp-retry' } })

    await createOnboardingStarterBots(['ui-ux-design', 'android-dev', 'server-dev'], agents)

    expect(createBotMock).toHaveBeenCalledTimes(1)
    expect(createBotMock.mock.calls[0]?.[1]).toMatchObject({
      fromTemplate: { id: 'server-dev' },
      agent: 'pi'
    })
    expect(updateBotMock.mock.calls.map(([bot, patch]) => [bot.templateId, patch])).toEqual([
      ['product-planning', { sidebarOrder: 0 }],
      ['ui-ux-design', { sidebarOrder: 1 }],
      ['android-dev', { sidebarOrder: 2 }],
      ['server-dev', { sidebarOrder: 3 }]
    ])
    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]?.id).toBe(ONBOARDING_STARTER_BOT_FOLDER_ID)
    expect(folderLayout.folders[0]?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-uxd`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-srv`,
      `${LOCAL_EXECUTION_HOST_ID}/grp-retry`
    ])
  })

  it('does not block bot creation, group creation, or completion when saving folders fails (TC5)', async () => {
    const createdBots: Bot[] = [makeBot('bot-plan', 'product-planning')]
    readHostBotsMock.mockImplementation(() => createdBots)
    createBotMock.mockImplementationOnce(async (_hostId, params) => {
      const bot = makeBot('bot-srv', 'server-dev', params.agent)
      createdBots.push(bot)
      return bot
    })
    saveFoldersMock.mockRejectedValueOnce(new Error('storage full'))
    callBotGroupRpcMock.mockResolvedValueOnce({ group: { id: 'grp-mobile' } })
    const setError = vi.fn()

    const completed = await ensureOnboardingStarterBots(
      ['server-dev'],
      uniformStarterBotAgents('claude'),
      setError
    )

    expect(completed).toBe(true)
    expect(setError).not.toHaveBeenCalled()
    expect(createBotMock).toHaveBeenCalledTimes(1)
    expect(callBotGroupRpcMock).toHaveBeenCalledWith(
      { hostId: LOCAL_EXECUTION_HOST_ID },
      'bots.groups.create',
      { name: 'Mobile Team', botIds: ['bot-plan', 'bot-srv'] }
    )
    expect(saveFoldersMock).toHaveBeenCalledTimes(1)
  })

  it('creates the folder in Korean or English and keeps one folder across language switches (TC6)', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev')
    ])
    callBotGroupRpcMock.mockResolvedValue({ group: { id: 'grp-mobile' } })
    const previousLanguage = i18n.language
    const hadKo = i18n.hasResourceBundle('ko', 'translation')
    const hadEn = i18n.hasResourceBundle('en', 'translation')
    const prevKo = hadKo ? i18n.getResourceBundle('ko', 'translation') : undefined
    const prevEn = hadEn ? i18n.getResourceBundle('en', 'translation') : undefined

    try {
      i18n.addResourceBundle(
        'ko',
        'translation',
        { components: { onboarding: { starterBots: koLocale.components.onboarding.starterBots } } },
        true,
        true
      )
      i18n.addResourceBundle(
        'en',
        'translation',
        { components: { onboarding: { starterBots: enLocale.components.onboarding.starterBots } } },
        true,
        true
      )

      await i18n.changeLanguage('ko')
      await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))
      expect(folderLayout.folders).toHaveLength(1)
      expect(folderLayout.folders[0]?.name).toBe('모바일 개발')

      await i18n.changeLanguage('en')
      await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))
      expect(folderLayout.folders).toHaveLength(1)
      expect(folderLayout.folders[0]?.name).toBe('모바일 개발')

      folderLayout = { folders: [], loose: [] }
      await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))
      expect(folderLayout.folders).toHaveLength(1)
      expect(folderLayout.folders[0]?.name).toBe('Mobile Development')

      await i18n.changeLanguage('ko')
      await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))
      expect(folderLayout.folders).toHaveLength(1)
      expect(folderLayout.folders[0]?.name).toBe('Mobile Development')
    } finally {
      if (hadKo) {
        i18n.addResourceBundle('ko', 'translation', prevKo, false, true)
      } else {
        i18n.removeResourceBundle('ko', 'translation')
      }
      if (hadEn) {
        i18n.addResourceBundle('en', 'translation', prevEn, false, true)
      } else {
        i18n.removeResourceBundle('en', 'translation')
      }
      await i18n.changeLanguage(previousLanguage)
    }
  })

  it('creates one group for the planning bot and selected existing development bots', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-uxd', 'ui-ux-design'),
      makeBot('bot-srv', 'server-dev')
    ])

    await createOnboardingStarterBots(
      ['android-dev', 'server-dev'],
      uniformStarterBotAgents('claude')
    )

    expect(callBotGroupRpcMock).toHaveBeenCalledWith(
      { hostId: LOCAL_EXECUTION_HOST_ID },
      'bots.groups.create',
      { name: 'Mobile Team', botIds: ['bot-plan', 'bot-and', 'bot-srv'] }
    )
  })

  it('does not create a group when grouping is disabled or an exact group already exists', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev')
    ])
    const agents = uniformStarterBotAgents('claude')

    await createOnboardingStarterBots(['android-dev'], agents, { createGroup: false })
    expect(callBotGroupRpcMock).not.toHaveBeenCalled()

    readBotGroupsOnHostMock.mockReturnValue([
      { members: [{ botId: 'bot-plan' }, { botId: 'bot-and' }], name: 'Existing' }
    ])
    await createOnboardingStarterBots(['android-dev'], agents)
    expect(callBotGroupRpcMock).not.toHaveBeenCalled()
  })

  it('reuses the starter folder when renamed or matching by name instead of duplicating it', async () => {
    const bots = [
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-ios', 'ios-dev')
    ]
    readHostBotsMock.mockReturnValue(bots)
    callBotGroupRpcMock.mockResolvedValue({ group: { id: 'grp-mobile' } })

    // 1. Renamed folder created earlier by onboarding is recognized by its fixed id and keeps its custom icon.
    folderLayout = {
      folders: [
        {
          id: ONBOARDING_STARTER_BOT_FOLDER_ID,
          name: 'Renamed Folder',
          icon: 'Star',
          folded: false,
          keys: [`${LOCAL_EXECUTION_HOST_ID}/bot-plan`]
        }
      ],
      loose: []
    }

    await createOnboardingStarterBots(['android-dev', 'ios-dev'], uniformStarterBotAgents('claude'))

    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]?.id).toBe(ONBOARDING_STARTER_BOT_FOLDER_ID)
    expect(folderLayout.folders[0]?.name).toBe('Renamed Folder')
    expect(folderLayout.folders[0]?.icon).toBe('Star')
    expect(folderLayout.folders[0]?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-ios`,
      `${LOCAL_EXECUTION_HOST_ID}/grp-mobile`
    ])

    // 2. A user-created folder with the same name is reused instead of creating a duplicate.
    folderLayout = {
      folders: [
        {
          id: 'user-folder-id',
          name: 'Mobile Development',
          icon: 'Star',
          folded: false,
          keys: [`${LOCAL_EXECUTION_HOST_ID}/other-bot`]
        }
      ],
      loose: []
    }

    await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))

    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]?.id).toBe('user-folder-id')
    expect(folderLayout.folders[0]?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/other-bot`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
      `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
      `${LOCAL_EXECUTION_HOST_ID}/grp-mobile`
    ])
  })

  it('does not move bots or groups that already belong to another folder', async () => {
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-and', 'android-dev')
    ])
    readBotGroupsOnHostMock.mockReturnValue([
      {
        id: 'grp-existing',
        members: [{ botId: 'bot-plan' }, { botId: 'bot-and' }],
        name: 'Existing'
      }
    ])
    folderLayout = {
      folders: [
        {
          id: 'other-folder',
          name: 'Custom Work',
          icon: 'Box',
          folded: false,
          keys: [`${LOCAL_EXECUTION_HOST_ID}/bot-and`, `${LOCAL_EXECUTION_HOST_ID}/grp-existing`]
        }
      ],
      loose: [`${LOCAL_EXECUTION_HOST_ID}/bot-plan`]
    }

    await createOnboardingStarterBots(['android-dev'], uniformStarterBotAgents('claude'))

    const otherFolder = folderLayout.folders.find((f) => f.id === 'other-folder')
    const starterFolder = folderLayout.folders.find(
      (f) => f.id === ONBOARDING_STARTER_BOT_FOLDER_ID
    )
    expect(otherFolder?.keys).toEqual([
      `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
      `${LOCAL_EXECUTION_HOST_ID}/grp-existing`
    ])
    expect(starterFolder?.icon).toBe(ONBOARDING_STARTER_BOT_FOLDER_ICON)
    expect(starterFolder?.keys).toEqual([`${LOCAL_EXECUTION_HOST_ID}/bot-plan`])
    expect(folderLayout.loose).toEqual([])
  })
})
