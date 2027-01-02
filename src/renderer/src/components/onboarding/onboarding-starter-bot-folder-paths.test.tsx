// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react'
import { useRef } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'

const {
  readHostBotsMock,
  callBotGroupRpcMock,
  saveFoldersMock,
  setMobileBotSetupMock,
  prepareSkippedOnboardingPreferencesMock
} = vi.hoisted(() => ({
  readHostBotsMock: vi.fn((): Bot[] => []),
  callBotGroupRpcMock: vi.fn(async () => ({ group: { id: 'grp-mobile' } })),
  saveFoldersMock: vi.fn(),
  setMobileBotSetupMock: vi.fn(),
  prepareSkippedOnboardingPreferencesMock: vi.fn(async () => true)
}))

vi.mock('@/lib/bot-catalog', () => ({
  createBot: vi.fn(),
  readBotsEnabled: () => true,
  readHostBots: readHostBotsMock,
  refreshBotHost: async () => undefined,
  updateBot: async () => undefined
}))
vi.mock('../feature-wall/setup/mobile-bots/mobile-bot-setup-install', () => ({
  installMobileBots: async () => undefined,
  readMobileBotInstall: () => ({ runningHostId: null, outcomes: {}, unusableBots: new Set() })
}))
vi.mock('@/lib/bot-group-rpc', () => ({ callBotGroupRpc: callBotGroupRpcMock }))
vi.mock('@/lib/bot-group-catalog-snapshot', () => ({ readBotGroupsOnHost: () => [] }))
vi.mock('@/lib/bot-group-list', () => ({ refreshBotHostGroups: async () => undefined }))
vi.mock('../bots/folders/bot-folder-storage', () => ({ saveFolders: saveFoldersMock }))
vi.mock('@/diagnostics/telemetry/telemetry', () => ({ track: () => undefined }))
vi.mock('@/app-shell/appearance/document-theme', () => ({ applyDocumentTheme: () => undefined }))
vi.mock('./onboarding-completion-agent-launch', () => ({
  launchOnboardingCompletionAgent: async () => undefined
}))
vi.mock('./onboarding-flow-state', async (importOriginal) => {
  const actual = await importOriginal<typeof OnboardingFlowStateModule>()
  return {
    ...actual,
    prepareSkippedOnboardingPreferences: prepareSkippedOnboardingPreferencesMock
  }
})
vi.mock('@/store/index', () => ({
  useAppStore: {
    getState: () => ({ mobileBotSetup: null, setMobileBotSetup: setMobileBotSetupMock })
  }
}))
vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => ({ mobileBotSetup: null, setMobileBotSetup: setMobileBotSetupMock })
  }
}))

import type { FolderLayout } from '../bots/folders/bot-sidebar-folders'
import type * as OnboardingFlowStateModule from './onboarding-flow-state'
import { ONBOARDING_STARTER_BOT_FOLDER_ICON } from './onboarding-starter-bot-folder'
import {
  ONBOARDING_STARTER_BOT_FOLDER_ID,
  uniformStarterBotAgents
} from './onboarding-starter-bots'
import { useOnboardingDismiss } from './use-onboarding-dismiss'
import { useOnboardingFlowActions } from './use-onboarding-flow-actions'

function makeBot(id: string, templateId: string): Bot {
  return {
    id,
    name: templateId,
    hostId: LOCAL_EXECUTION_HOST_ID,
    folder: id,
    folderWorkspaceId: `fw-${id}`,
    agent: 'claude',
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

const EXPECTED_KEYS = [
  `${LOCAL_EXECUTION_HOST_ID}/bot-plan`,
  `${LOCAL_EXECUTION_HOST_ID}/bot-uxd`,
  `${LOCAL_EXECUTION_HOST_ID}/bot-and`,
  `${LOCAL_EXECUTION_HOST_ID}/bot-ios`,
  `${LOCAL_EXECUTION_HOST_ID}/bot-mwb`,
  `${LOCAL_EXECUTION_HOST_ID}/bot-srv`,
  `${LOCAL_EXECUTION_HOST_ID}/grp-mobile`
]

describe('onboarding starter folder exit paths (TC3)', () => {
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
    readHostBotsMock.mockReturnValue([
      makeBot('bot-plan', 'product-planning'),
      makeBot('bot-uxd', 'ui-ux-design'),
      makeBot('bot-and', 'android-dev'),
      makeBot('bot-ios', 'ios-dev'),
      makeBot('bot-mwb', 'mobile-web-dev'),
      makeBot('bot-srv', 'server-dev')
    ])
  })

  it('places all 6 starter bots and the team group in the starter folder on set up later', async () => {
    const closeWith = vi.fn(async () => true)
    const { result } = renderHook(() =>
      useOnboardingFlowActions({
        canNavigate: () => true,
        isFinalStep: false,
        busyLabel: null,
        setBusyLabel: () => undefined,
        setError: () => undefined,
        currentStep: { id: 'theme', stepNumber: 2, valueKind: 'theme' },
        consumeStepDurationMs: () => 0,
        trackTaskSourcesSnapshot: () => undefined,
        settings: null,
        persistCurrentStep: async () => ({ ok: true }),
        selectedWorkspaceId: null,
        closeWith,
        openModal: () => undefined,
        getNextStepIndex: (idx) => idx + 1,
        onOnboardingChange: () => undefined,
        stepIndex: 0,
        setStepIndex: () => undefined,
        selectedAgent: 'claude',
        starterBotKinds: [],
        createStarterGroup: false,
        starterBotAgents: uniformStarterBotAgents('claude'),
        resolveDefaultStarterBotAgents: async () => uniformStarterBotAgents('claude'),
        agentSurface: 'terminal',
        themeLookBaseline: null,
        setTheme: () => undefined,
        updateSettings: async () => undefined,
        skipOptions: { skipIntegrations: true, skipWindowsTerminal: true, skipStarterBots: false }
      })
    )

    await act(async () => {
      await result.current.setUpLater()
    })

    expect(closeWith).toHaveBeenCalledWith('completed', expect.any(Number), 'workspace')
    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]).toMatchObject({
      id: ONBOARDING_STARTER_BOT_FOLDER_ID,
      icon: ONBOARDING_STARTER_BOT_FOLDER_ICON,
      keys: EXPECTED_KEYS
    })
  })

  it('places all 6 starter bots and the team group in the starter folder on dismiss', async () => {
    const closeWith = vi.fn(async () => true)
    const { result } = renderHook(() =>
      useOnboardingDismiss({
        canNavigate: () => true,
        inFlightRef: useRef(false),
        busyLabel: null,
        setBusyLabel: () => undefined,
        setError: () => undefined,
        stepNumber: 1,
        resolveDefaultStarterBotAgents: async () => uniformStarterBotAgents('claude'),
        consumeStepDurationMs: () => 0,
        closeWith
      })
    )

    await act(async () => {
      await result.current()
    })

    expect(closeWith).toHaveBeenCalledWith('dismissed', 1, undefined, {
      durationMs: 0,
      advancedVia: 'button'
    })
    expect(folderLayout.folders).toHaveLength(1)
    expect(folderLayout.folders[0]).toMatchObject({
      id: ONBOARDING_STARTER_BOT_FOLDER_ID,
      icon: ONBOARDING_STARTER_BOT_FOLDER_ICON,
      keys: EXPECTED_KEYS
    })
  })
})
