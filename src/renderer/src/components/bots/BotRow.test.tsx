// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ACTIVITY_HOVER_CARD_REST_MS } from '@/components/activity/thread-preview/activity-thread-hover-card-intent'
import { ConfirmationDialogProvider } from '@/components/dismiss/confirmation/confirmation-dialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { stampBotHost } from '@/lib/bot-catalog-snapshot'
import { installSharedBotHostCatalog } from '@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog'
import { makeFolderWorkspace } from '@/store/folder-workspaces/folder-workspace.test-fixture'
import { toRuntimeExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { Bot } from '../../../../shared/bot-types'
import { BotRow } from './BotRow'

vi.mock('./team-share/BotTeamShareDialogHost', () => ({
  BotTeamShareDialogHost: ({ bot }: { bot: Bot }) => <div role="dialog">{bot.id}</div>
}))

const bot: Bot = {
  id: 'ada',
  name: 'Ada',
  hostId: 'local',
  folder: 'ada',
  folderWorkspaceId: 'fw-ada',
  agent: 'claude',
  avatar: null,
  paused: false,
  notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
  members: [],
  slack: null,
  linear: null,
  github: null,
  chatSessionId: 'chat-ada',
  createdAt: 1,
  updatedAt: 1
}

let uninstall = (): void => {}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  uninstall()
  Reflect.deleteProperty(window, 'api')
})

describe('BotRow context menu', () => {
  it('Share… opens the Share dialog for that row', async () => {
    const pending = (): Promise<never> => new Promise(() => {})
    Reflect.set(window, 'api', {
      sharedBotHosts: {
        list: async () => ({ hosts: [], sharing: true }),
        onChanged: () => () => {}
      },
      runtime: { call: pending }
    })
    await act(async () => {
      uninstall = installSharedBotHostCatalog()
    })
    render(
      <ConfirmationDialogProvider>
        <TooltipProvider>
          <BotRow
            bot={bot}
            home={makeFolderWorkspace({ id: 'fw-ada', folderPath: '/bots/ada' })}
            isActive={false}
            onOpen={() => {}}
          />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.contextMenu(screen.getByText('Ada'))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Share…' }))
    expect(screen.getByRole('dialog').textContent).toBe('ada')
  })
})

describe('BotRow agent badge', () => {
  it('renders agent badge for local, paused, remote, and shared bots and updates on agent change', async () => {
    Reflect.set(window, 'api', {
      sharedBotHosts: {
        list: async () => ({
          hosts: [
            {
              environmentId: 'shared-host-1',
              ownerName: 'Nora',
              ownerEmail: 'nora@example.com',
              botIds: ['shared-bot']
            }
          ],
          sharing: true
        }),
        onChanged: () => () => {}
      },
      runtime: { call: () => new Promise(() => {}) }
    })
    await act(async () => {
      uninstall = installSharedBotHostCatalog()
    })

    const home = makeFolderWorkspace({ id: 'fw-ada', folderPath: '/bots/ada' })
    const { rerender } = render(
      <ConfirmationDialogProvider>
        <TooltipProvider>
          <BotRow bot={bot} home={home} isActive={false} onOpen={() => {}} />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )
    expect(screen.getByRole('img', { name: 'Agent: Claude Code' })).toBeTruthy()

    rerender(
      <ConfirmationDialogProvider>
        <TooltipProvider>
          <BotRow
            bot={{ ...bot, agent: 'antigravity', paused: true }}
            home={home}
            isActive={false}
            onOpen={() => {}}
          />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )
    expect(screen.getByRole('img', { name: 'Agent: Antigravity' })).toBeTruthy()

    rerender(
      <ConfirmationDialogProvider>
        <TooltipProvider>
          <BotRow
            bot={stampBotHost(toRuntimeExecutionHostId('paired-host-1'), {
              ...bot,
              agent: 'codex'
            })}
            home={home}
            isActive={false}
            onOpen={() => {}}
          />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )
    expect(screen.getByRole('img', { name: 'Agent: Codex' })).toBeTruthy()

    rerender(
      <ConfirmationDialogProvider>
        <TooltipProvider>
          <BotRow
            bot={stampBotHost(toRuntimeExecutionHostId('shared-host-1'), {
              ...bot,
              id: 'shared-bot',
              agent: 'gemini'
            })}
            home={home}
            isActive={false}
            onOpen={() => {}}
          />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )
    expect(screen.getByRole('img', { name: 'Agent: Gemini' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Shared by Nora' })).toBeTruthy()
  })
})

describe('BotRow popped-out window marker icon', () => {
  it('shows only the tooltip on pointer hover and keyboard focus while the rest of the row still opens the hover card', () => {
    vi.useFakeTimers()
    render(
      <ConfirmationDialogProvider>
        <TooltipProvider delayDuration={0}>
          <BotRow
            bot={bot}
            home={makeFolderWorkspace({ id: 'fw-ada', folderPath: '/bots/ada' })}
            isActive={false}
            windowMarkerKey="win-2"
            onOpen={() => {}}
          />
        </TooltipProvider>
      </ConfirmationDialogProvider>
    )

    const badge = screen.getByRole('img', { name: 'In another window' })
    const title = screen.getByText('Ada')

    // Hovering the popped-out icon shows only its tooltip, not the row hover card.
    fireEvent.pointerOver(badge, { pointerType: 'mouse', clientX: 200, clientY: 20 })
    fireEvent.pointerMove(badge, { pointerType: 'mouse', clientX: 201, clientY: 20 })
    act(() => {
      vi.advanceTimersByTime(ACTIVITY_HOVER_CARD_REST_MS + 100)
    })
    expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe(
      'In another window'
    )
    expect(document.querySelector('[data-slot="hover-card-content"]')).toBeNull()

    // Moving onto the rest of the row closes the tooltip and opens the hover card.
    fireEvent.pointerOut(badge, { pointerType: 'mouse', relatedTarget: title })
    fireEvent.pointerOver(title, { pointerType: 'mouse', clientX: 60, clientY: 20 })
    fireEvent.pointerMove(title, { pointerType: 'mouse', clientX: 61, clientY: 20 })
    act(() => {
      vi.advanceTimersByTime(ACTIVITY_HOVER_CARD_REST_MS + 100)
    })
    expect(document.querySelector('[data-slot="hover-card-content"]')).not.toBeNull()

    // Moving back onto the icon dismisses the hover card and shows only the tooltip.
    fireEvent.pointerOut(title, { pointerType: 'mouse', relatedTarget: badge })
    fireEvent.pointerOver(badge, { pointerType: 'mouse', clientX: 202, clientY: 20 })
    fireEvent.pointerMove(badge, { pointerType: 'mouse', clientX: 203, clientY: 20 })
    act(() => {
      vi.advanceTimersByTime(ACTIVITY_HOVER_CARD_REST_MS + 100)
    })
    expect(document.querySelector('[data-slot="hover-card-content"]')).toBeNull()
    expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe(
      'In another window'
    )

    // Keyboard focus on the icon shows only its tooltip and does not open the hover card.
    fireEvent.pointerOut(badge, { pointerType: 'mouse', relatedTarget: null })
    const nativeMatches = Element.prototype.matches
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string
    ) {
      if (selector === ':focus-visible') {
        return this === document.activeElement
      }
      return nativeMatches.call(this, selector)
    })

    fireEvent.keyDown(window, { key: 'Tab' })
    act(() => {
      title.focus()
      vi.advanceTimersByTime(300)
    })
    expect(document.querySelector('[data-slot="hover-card-content"]')).not.toBeNull()

    fireEvent.keyDown(window, { key: 'Tab' })
    act(() => {
      badge.focus()
      vi.advanceTimersByTime(300)
    })
    expect(document.activeElement).toBe(badge)
    expect(document.querySelector('[data-slot="hover-card-content"]')).toBeNull()
    expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe(
      'In another window'
    )
  })
})
