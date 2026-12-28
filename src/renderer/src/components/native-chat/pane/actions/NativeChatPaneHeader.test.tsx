// @vitest-environment happy-dom

import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { BotChatCompletionMark } from '../../../bots/BotChatCompletionMark'
import { NativeChatPaneHeader } from './NativeChatPaneHeader'

vi.mock('@/store', () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      unifiedTabsByWorktree: {},
      workspaceSessionReady: true
    })
}))

vi.mock('@/store/use-app-store-keys', () => {
  const state: Record<string, unknown> = { unifiedTabsByWorktree: {}, workspaceSessionReady: true }
  return {
    useAppStoreEntry: () => undefined,
    useAppStoreKey: (key: string, selector?: (value: unknown) => unknown) =>
      selector ? selector(state[key]) : state[key],
    useAppStoreFields: (_keys: string[], selector: (value: unknown) => unknown) => selector(state),
    useAppStoreFieldsWhen: (
      _when: boolean,
      _keys: string[],
      selector: (value: unknown) => unknown
    ) => selector(state)
  }
})

vi.mock('@/lib/bots/workspaces/bot-workspace', () => ({
  useBotForChatTab: () => ({
    id: 'bot-1',
    name: 'Atlas',
    hostId: 'local',
    folder: 'atlas',
    folderWorkspaceId: 'folder:atlas',
    agent: 'claude',
    avatar: null,
    paused: false,
    notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
    members: [],
    slack: null,
    linear: null,
    github: null,
    chatSessionId: 'home-1',
    createdAt: 1,
    updatedAt: 1
  })
}))

vi.mock('../../../bots/use-bot-chat-completion', () => ({
  useBotChatCompletion: () => 'done'
}))

vi.mock('@/hooks/theme/use-document-dark-theme', () => ({
  useDocumentDarkTheme: () => false
}))

vi.mock('./use-structured-chat-pane-actions', () => ({
  useStructuredChatPaneActions: () => ({ onSplitRight: () => {} })
}))

vi.mock('@/lib/keyboard/useShortcutLabel', () => ({
  useShortcutKeyComboDetails: () => []
}))

vi.mock('@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog', () => ({
  useSharedBotHostOf: () => null
}))

vi.mock('@/lib/bot-host-status', () => ({
  useBotHomeRuleApplies: () => true
}))

describe('NativeChatPaneHeader completion badge', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('applies an opaque canvas-mixed background only inside NativeChatPaneHeader', () => {
    const { container: headerContainer } = render(
      <TooltipProvider>
        <NativeChatPaneHeader
          tabId="tab-1"
          worktreeId="folder:atlas"
          groupId="group-1"
          nativeChat={{ sessionId: 'side-1', agent: 'claude' }}
          focused
          colorScheme="light"
        />
      </TooltipProvider>
    )

    const headerBadge = headerContainer.querySelector('[data-bot-chat-completion="done"]')
    expect(headerBadge).not.toBeNull()
    expect(headerBadge?.className).toContain('bg-status-success-background')
    expect(headerBadge?.className).toContain(
      '[--status-success-background:color-mix(in_srgb,var(--status-success)_10%,var(--orca-pane-title-bg,var(--chat-canvas)))]'
    )

    const { container: standaloneContainer } = render(<BotChatCompletionMark completion="done" />)
    const standaloneBadge = standaloneContainer.querySelector('[data-bot-chat-completion="done"]')
    expect(standaloneBadge).not.toBeNull()
    expect(standaloneBadge?.className).toContain('bg-status-success-background')
    expect(standaloneBadge?.className).not.toContain('--status-success-background:')
  })
})
