import { describe, expect, it } from 'vitest'
import { folderWorkspaceKey } from '#shared/workspace/identity/workspace-scope'
import { botSessionInstructions } from '../chats/bot-session-instructions'
import { botRulesBlock, botRulesSections, botSessionPreamble } from '../turns/bot-preamble'
import { createBotTurnContext } from '../turns/bot-turn-context'

const TAKEN = { instructionsRecorded: true }

const SLACK_IDENTITY_LINE =
  "- Slack is always you, the bot: `orca slack` (`find [--search '<words>' --workspace <name>]|read|post|react|edit`; correct a post with `slack edit <ref>`, never a second post; ask your owner if a place or workspace is ambiguous)."

describe('per-bot chat app rules outside the shared preamble cache', () => {
  it('never leaks one bot’s connected chat apps through the shared rules cache', async () => {
    const slackBot = {
      id: 'b-slack',
      name: 'SlackBot',
      agent: 'claude' as const,
      folderWorkspaceId: 'home-slack',
      slack: { appId: 'A1', teamId: 'T1' },
      slackApps: [{ appId: 'A1', teamId: 'T1' }]
    }
    const plainBot = {
      id: 'b-plain',
      name: 'PlainBot',
      agent: 'claude' as const,
      folderWorkspaceId: 'home-plain',
      slack: null
    }
    const fs = { readText: async () => null }

    const slackPreamble = await botSessionPreamble(
      [slackBot, plainBot],
      { workspaceId: folderWorkspaceKey('home-slack'), launchDirectory: '/tmp/slack' },
      fs
    )
    const plainPreamble = await botSessionPreamble(
      [slackBot, plainBot],
      { workspaceId: folderWorkspaceKey('home-plain'), launchDirectory: '/tmp/plain' },
      fs
    )

    expect(slackPreamble).toContain(SLACK_IDENTITY_LINE)
    expect(plainPreamble).not.toContain('Slack is always you, the bot:')
    expect(plainPreamble).not.toContain('--leave-thread')
    expect(botRulesBlock('claude')).toBe(botRulesSections('claude').block)
    expect(botRulesBlock('claude', null, ['slack'])).toBe(botRulesSections('claude').block)
    expect(botRulesBlock('claude', null, [])).not.toContain('Slack is always you, the bot:')
  })

  it('refreshes a running chat on the next turn when connected chat apps change', async () => {
    const fs = {
      readText: async () => null,
      listNames: async () => [],
      replaceText: async () => false,
      writeText: async () => false
    }
    let connected: ('slack' | 'imessage')[] = []
    const context = createBotTurnContext(
      fs,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      () => ({ name: 'Scout' }),
      undefined,
      () => connected
    )
    await botSessionInstructions(
      context,
      [{ id: 'b1', name: 'Scout', agent: 'claude', folderWorkspaceId: 'home', slack: null }],
      {
        sessionId: 's1',
        provider: 'claude',
        location: { workspaceId: folderWorkspaceKey('home') },
        providerHandleChain: [],
        instructionsEachStart: false
      },
      '/tmp/scout',
      null,
      fs
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    const msg = {
      kind: 'message' as const,
      role: 'user' as const,
      blocks: [{ type: 'text' as const, text: 'hi' }]
    }
    const first = await context.plan('s1', msg)
    first?.given(TAKEN)

    // No change -> no rules update.
    expect(await context.plan('s1', msg)).toBeNull()

    // Connect Slack -> next turn receives updated rules containing the Slack line.
    connected = ['slack']
    const updated = await context.plan('s1', msg)
    expect(updated?.text).toContain('[Synapse Lab rules update:')
    expect(updated?.text).toContain(SLACK_IDENTITY_LINE)
    updated?.given(TAKEN)
    expect(await context.plan('s1', msg)).toBeNull()
  })
})
