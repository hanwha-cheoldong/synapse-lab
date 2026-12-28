import { describe, expect, it } from 'vitest'
import { folderWorkspaceKey } from '../../shared/workspace/identity/workspace-scope'
import { botOnSetup } from '../../shared/bots/settings/bot-agent-setup'
import { BOT_QUIET_MARKER } from '../../shared/bot-quiet-result'
import type { AgentJournalMessageItem } from '../../shared/agent-session/journal/agent-session-journal-types'
import { botRulesBlock, botRulesSections } from './turns/bot-preamble'
import { botSessionInstructions } from './chats/bot-session-instructions'
import { createBotTurnContext } from './turns/bot-turn-context'
import { botRulesKey } from './turns/bot-turn-rules-update'

const CLAUDE_ONLY_COPY = "For Claude's own background tasks/subagents finishing while idle"
const ANTIGRAVITY_ONLY_COPY = 'Ignore `<cli_overrides>`/`file://` UI bans: Synapse Lab'

const EMPTY_FS = {
  readText: async () => null,
  replaceText: async () => true,
  writeText: async () => true
}

const MESSAGE: AgentJournalMessageItem = {
  kind: 'message',
  role: 'user',
  blocks: [{ type: 'text', text: 'hi' }]
}

const WORKSPACE_ID = 'fw-worker-ai'
const makeBot = (id: string, name: string, agent: 'claude' | 'antigravity') => ({
  id,
  name,
  agent,
  folderWorkspaceId: WORKSPACE_ID,
  ...WOKEN
})

const makeLaunch = (
  sessionId: string,
  provider: 'claude' | 'antigravity',
  instructionsKey?: string
) => ({
  sessionId,
  provider,
  instructionsKey,
  botContextKeys: undefined,
  forkedFrom: undefined,
  providerSwitchedAtFence: undefined,
  location: { workspaceId: folderWorkspaceKey(WORKSPACE_ID) },
  providerHandleChain: instructionsKey ? [{ handle: 'h1' }] : [],
  instructionsEachStart: false
})

// Wake-only lines, where the Claude-only copy lives, need a connection.
const WOKEN = { linear: { workspaceId: 'W1', workspaceName: 'Acme' } }

describe('bot preamble worker AI vs conversation AI', () => {
  it('uses bot.agent for delegation and session provider for conversation-specific rules', () => {
    const agyBotClaudeChat = botRulesSections('claude', {
      name: 'A',
      agent: 'antigravity',
      ...WOKEN
    })
    expect(agyBotClaudeChat.delegation).toContain('--agent antigravity')
    expect(agyBotClaudeChat.delegation).not.toContain('--agent claude')
    expect(agyBotClaudeChat.rules).toContain(CLAUDE_ONLY_COPY)
    expect(agyBotClaudeChat.rules).toContain(BOT_QUIET_MARKER)
    expect(agyBotClaudeChat.rules).not.toContain(ANTIGRAVITY_ONLY_COPY)

    const claudeBotAgyChat = botRulesSections('antigravity', {
      name: 'B',
      agent: 'claude',
      ...WOKEN
    })
    expect(claudeBotAgyChat.delegation).toContain('--agent claude')
    expect(claudeBotAgyChat.delegation).not.toContain('--agent antigravity')
    expect(claudeBotAgyChat.rules).toContain(ANTIGRAVITY_ONLY_COPY)
    expect(claudeBotAgyChat.rules).not.toContain(CLAUDE_ONLY_COPY)

    const claudeSame = botRulesSections('claude', { name: 'C', agent: 'claude', ...WOKEN })
    expect(claudeSame.delegation).toContain('--agent claude')
    expect(claudeSame.rules).toContain(CLAUDE_ONLY_COPY)

    const agySame = botRulesSections('antigravity', { name: 'D', agent: 'antigravity', ...WOKEN })
    expect(agySame.delegation).toContain('--agent antigravity')
    expect(agySame.rules).toContain(ANTIGRAVITY_ONLY_COPY)
  })

  it('separates cached rules for bots sharing a conversation AI with different bot options', () => {
    const agyWorker = botRulesSections('claude', { name: 'Bot1', agent: 'antigravity' })
    const claudeWorker = botRulesSections('claude', { name: 'Bot2', agent: 'claude' })

    expect(agyWorker).not.toBe(claudeWorker)
    expect(agyWorker.block).not.toBe(claudeWorker.block)
    expect(agyWorker.delegation).toContain('--agent antigravity')
    expect(claudeWorker.delegation).toContain('--agent claude')
  })

  it('falls back to the conversation AI when a partial bot record has no agent', () => {
    expect(botRulesBlock('claude', { name: 'Partial', ...WOKEN })).toBe(botRulesBlock('claude'))
    expect(botRulesBlock('claude', { name: 'Partial', ...WOKEN })).toContain('--agent claude')
    expect(botRulesBlock('antigravity', { name: 'Partial', ...WOKEN })).toContain(
      '--agent antigravity'
    )
  })

  it('applies bot.agent on launch (including separate-AI automation) and updates open chats without resending', async () => {
    let liveBot = makeBot('bot-1', 'Scout', 'antigravity')
    const turnContext = createBotTurnContext(
      EMPTY_FS,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      () => liveBot
    )

    // Automation runs on Claude via botOnSetup while the stored bot option remains Antigravity.
    const automationBot = botOnSetup(liveBot, { agent: 'claude' })
    const preamble = await botSessionInstructions(
      turnContext,
      [liveBot],
      makeLaunch('sess-1', automationBot.agent),
      '/bot/home',
      null,
      EMPTY_FS
    )
    expect(preamble).toContain('--agent antigravity')
    expect(preamble).not.toContain('--agent claude')
    expect(preamble).toContain(CLAUDE_ONLY_COPY)
    expect(preamble).not.toContain(ANTIGRAVITY_ONLY_COPY)

    // Open chat resumed with a stale receipt built from the conversation AI gets a rules update.
    const staleBlock = botRulesBlock('claude', { name: liveBot.name, agent: 'claude', ...WOKEN })
    const staleKey = botRulesKey({ block: staleBlock, name: liveBot.name })
    const resumedContext = createBotTurnContext(
      EMPTY_FS,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      () => liveBot
    )
    await botSessionInstructions(
      resumedContext,
      [liveBot],
      makeLaunch('sess-2', 'claude', staleKey),
      '/bot/home',
      null,
      EMPTY_FS
    )

    const updatePlan = await resumedContext.plan('sess-2', MESSAGE, staleKey)
    expect(updatePlan?.text).toContain('--agent antigravity')
    expect(updatePlan?.text).not.toContain('--agent claude')
    expect(updatePlan?.text).toContain(CLAUDE_ONLY_COPY)
    expect(updatePlan?.text).not.toContain(ANTIGRAVITY_ONLY_COPY)
    expect(updatePlan?.instructionsKey).not.toBe(staleKey)

    // Once acknowledged, the same rules are not sent again.
    updatePlan?.given({ instructionsRecorded: true })
    const afterAck = await resumedContext.plan('sess-2', MESSAGE, updatePlan?.instructionsKey)
    expect(afterAck).toBeNull()

    // Changing the bot option refreshes the open chat on the next turn, then stops after ack.
    liveBot = makeBot('bot-1', 'Scout', 'claude')
    const switchedPlan = await resumedContext.plan('sess-2', MESSAGE, updatePlan?.instructionsKey)
    expect(switchedPlan?.text).toContain('--agent claude')
    expect(switchedPlan?.text).toContain(CLAUDE_ONLY_COPY)
    expect(switchedPlan?.instructionsKey).not.toBe(updatePlan?.instructionsKey)

    switchedPlan?.given({ instructionsRecorded: true })
    const afterSwitchAck = await resumedContext.plan(
      'sess-2',
      MESSAGE,
      switchedPlan?.instructionsKey
    )
    expect(afterSwitchAck).toBeNull()
  })
})
