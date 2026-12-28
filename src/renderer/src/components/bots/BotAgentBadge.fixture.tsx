import type React from 'react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { TooltipProvider } from '../ui/tooltip'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import { makeFolderWorkspace } from '@/store/folder-workspaces/folder-workspace.test-fixture'
import { publishBots } from '@/lib/bot-catalog-snapshot'
import type { Bot } from '../../../../shared/bot-types'
import { BotRow } from './sidebar/rows/BotRow'

function makeBot(id: string, name: string, fields: Partial<Bot> = {}): Bot {
  return {
    id,
    name,
    hostId: 'local',
    folder: id,
    folderWorkspaceId: `fw-${id}`,
    agent: 'claude',
    avatar: null,
    paused: false,
    notifications: {
      needsPermission: true,
      taskComplete: true,
      couldNotFinish: true
    },
    members: [],
    slack: null,
    linear: null,
    github: null,
    chatSessionId: `chat-${id}`,
    createdAt: 1,
    updatedAt: 1,
    ...fields
  }
}

const claudeBot = makeBot('claude-bot', 'Release Manager', { agent: 'claude' })
const antigravityBot = makeBot('agy-bot', 'Design Reviewer', { agent: 'antigravity' })
const codexBot = makeBot('codex-bot', 'PR Triage', { agent: 'codex' })
const geminiBot = makeBot('gemini-bot', 'Docs Writer', { agent: 'gemini' })
const pausedBot = makeBot('paused-bot', 'Disk Monitor', { agent: 'claude', paused: true })
const longNameBot = makeBot('long-bot', 'Quarterly Planning & Investor Update Assistant', {
  agent: 'antigravity'
})

const allBots = [claudeBot, antigravityBot, codexBot, geminiBot, pausedBot, longNameBot]

function BotSidebarPreview({ bots }: { bots: readonly Bot[] }): React.JSX.Element {
  return (
    <ConfirmationDialogProvider>
      <div className="flex flex-col rounded-lg border border-border bg-worktree-sidebar py-1 pr-1.5 text-worktree-sidebar-foreground">
        {bots.map((entry) => (
          <BotRow
            key={entry.id}
            bot={entry}
            home={makeFolderWorkspace({
              id: entry.folderWorkspaceId,
              folderPath: `/bots/${entry.folder}`
            })}
            isActive={entry.id === claudeBot.id}
            onOpen={() => {}}
          />
        ))}
      </div>
    </ConfirmationDialogProvider>
  )
}

function stubBotFixtureApi(bots: readonly Bot[]): void {
  publishBots(bots)
  const runtime = window.api.runtime
  Reflect.set(window.api, 'runtime', {
    ...runtime,
    call: (args: Parameters<typeof runtime.call>[0]) => {
      if (args.method === 'bots.list') {
        return Promise.resolve({ ok: true, result: { bots: [] } })
      }
      if (args.method === 'bots.upNext.unseen') {
        return Promise.resolve({ ok: true, result: { unseen: {} } })
      }
      if (args.method === 'bots.chats.list') {
        return Promise.resolve({ ok: true, result: { chats: [] } })
      }
      return Promise.resolve({ ok: true, result: {} })
    }
  })
}

export const list = defineFixture({
  width: 260,
  setup: () => {
    stubBotFixtureApi(allBots)
  },
  render: () => (
    <BotSidebarPreview bots={[claudeBot, antigravityBot, codexBot, geminiBot, pausedBot]} />
  )
})

export const paused = defineFixture({
  width: 260,
  setup: () => {
    stubBotFixtureApi([pausedBot])
  },
  render: () => <BotSidebarPreview bots={[pausedBot]} />
})

export const narrow = defineFixture({
  width: 196,
  setup: () => {
    stubBotFixtureApi([claudeBot, longNameBot, pausedBot])
  },
  render: () => <BotSidebarPreview bots={[claudeBot, longNameBot, pausedBot]} />
})

export const tooltip = defineFixture({
  width: 260,
  setup: () => {
    stubBotFixtureApi([claudeBot, antigravityBot])
  },
  render: () => (
    <TooltipProvider delayDuration={0}>
      <div className="pt-8">
        <BotSidebarPreview bots={[claudeBot, antigravityBot]} />
      </div>
    </TooltipProvider>
  ),
  interact: async (frame) => {
    const badge = frame.querySelector<HTMLElement>('[data-bot-agent-badge="antigravity"]')
    if (badge) {
      badge.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, pointerType: 'mouse' }))
      badge.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
})
