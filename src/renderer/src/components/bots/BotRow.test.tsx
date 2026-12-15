// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
