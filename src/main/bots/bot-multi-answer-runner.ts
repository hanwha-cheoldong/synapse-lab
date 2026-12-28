// Multi-AI answers: one question to 2-3 agents at once, each in its own read-only conversation in the
// bot's home. A conversation's agent only reads because the store marks it a read-only session (see
// `BotLookAroundStore.adoptReadOnlySessions`); picking one makes it an ordinary chat tab.
import { randomUUID } from 'node:crypto'
import { isBotAgent, type Bot } from '../../shared/bot-types'
import { OWNER_ACTS_FOR } from '../../shared/bots/access/bot-acts-for'
import {
  MULTI_ANSWER_ANSWER_LIMIT_MS,
  MULTI_ANSWER_MAX_AGENTS,
  MULTI_ANSWER_MIN_AGENTS,
  MULTI_ANSWER_QUESTION_MAX_CHARS,
  multiAnswerAgentSupported,
  multiAnswerHoldsComposer,
  multiAnswerPending,
  multiAnswerPrompt,
  type MultiAnswer,
  type MultiAnswerGroup
} from '../../shared/bots/bot-multi-answer'
import { agentSessionSendBodyFingerprint } from '../../shared/agent-session/requests/structured-agent-session-send-mutation'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import { botAgentOf, MultiAnswerRefusal, title } from './bot-multi-answer-refusal'
export { MultiAnswerRefusal } from './bot-multi-answer-refusal'
import { readAnswerProgress } from './bot-multi-answer-progress'
import { botOnAgent, closeReplacedBotChat } from './chats/bot-chat-replacement'
import { startBotSession } from './chats/bot-chat-session'
import { requireStructuredHost } from './hosts/bot-structured-host'
import { botMessageBody } from './runs/bot-run-message-body'
import { showBotSessionTab } from './chats/bot-session-tab-show'
import { watchBotTurnEnds, type BotRunSend } from './runs/bot-run-turn-watch'
import { botTurns } from './runs/bot-automation-sessions'
import type { BotMultiAnswerStore } from './bot-multi-answer-store'
import { hostOffersNewChatAgent } from '../runtime/rpc/methods/bots/roster/agent-choices'

const POLL_MS = 800

type Active = { sessionId: string; stopRequested: boolean }

export class BotMultiAnswerRunner {
  private readonly active = new Map<string, Active>()

  constructor(
    private readonly runtime: OrcaRuntimeService,
    private readonly store: BotMultiAnswerStore
  ) {}

  private botOf(botId: string): Bot {
    const bot = this.runtime.bots.list().find((entry) => entry.id === botId)
    if (!bot) {
      throw new MultiAnswerRefusal('bot_not_found')
    }
    return bot
  }

  /** A run a restart cut off is not running any more: its finished text stays, the rest is stopped. */
  settleOrphans(botId: string): void {
    this.store.settleRunning(botId, (sessionId) => this.active.has(sessionId))
  }

  async start(input: {
    botId: string
    chatSessionId: string
    question: string
    history: string
    agents: readonly string[]
  }): Promise<MultiAnswerGroup> {
    const bot = this.botOf(input.botId)
    const agents = [...new Set(input.agents)]
    if (agents.length < MULTI_ANSWER_MIN_AGENTS || agents.length > MULTI_ANSWER_MAX_AGENTS) {
      throw new MultiAnswerRefusal('agent_count')
    }
    const question = input.question.trim()
    if (!question || question.length > MULTI_ANSWER_QUESTION_MAX_CHARS) {
      throw new MultiAnswerRefusal('question_invalid')
    }
    for (const agent of agents) {
      if (!multiAnswerAgentSupported(agent)) {
        throw new MultiAnswerRefusal('agent_not_read_only')
      }
      if (!isBotAgent(agent) || !(await hostOffersNewChatAgent(this.runtime, agent))) {
        throw new MultiAnswerRefusal('agent_unavailable')
      }
    }
    const open = this.store
      .list(bot.id)
      .filter((g) => g.chatSessionId === input.chatSessionId && multiAnswerPending(g))
    if (open.some(multiAnswerHoldsComposer)) {
      throw new MultiAnswerRefusal('pick_first')
    }
    for (const spent of open) {
      this.cancel(spent.id)
    }
    const prompt = multiAnswerPrompt(input.history, question)
    const now = Date.now()
    const group: MultiAnswerGroup = {
      id: randomUUID(),
      botId: bot.id,
      chatSessionId: input.chatSessionId,
      question,
      createdAt: now,
      answers: agents.map((agent) => ({
        agent,
        sessionId: randomUUID(),
        status: 'running' as const,
        text: '',
        startedAt: now,
        blocked: 0
      }))
    }
    // Recorded before any session exists, so each launch already knows it only reads.
    this.store.add(group)
    this.store.rememberAgents(bot.id, agents)
    for (const answer of group.answers) {
      void this.run(group.id, answer.sessionId, answer.agent, prompt)
    }
    return group
  }

  private promptOf(group: MultiAnswerGroup, history: string): string {
    return multiAnswerPrompt(history, group.question)
  }

  private async run(
    groupId: string,
    sessionId: string,
    agent: string,
    prompt: string
  ): Promise<void> {
    const active: Active = { sessionId, stopRequested: false }
    this.active.set(sessionId, active)
    const group = this.store.get(groupId)
    if (!group) {
      this.active.delete(sessionId)
      return
    }
    const clientMessageId = randomUUID()
    const send: BotRunSend = {
      sessionId,
      clientMessageId,
      fingerprint: agentSessionSendBodyFingerprint(sessionId, botMessageBody(prompt))
    }
    const finish = (change: Partial<MultiAnswer>): void =>
      this.store.updateAnswer(groupId, sessionId, (current) => ({
        ...current,
        ...change,
        endedAt: Date.now()
      }))
    let poll: ReturnType<typeof setInterval> | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let watch: ReturnType<typeof watchBotTurnEnds> | undefined
    try {
      const host = await requireStructuredHost(this.runtime)
      watch = watchBotTurnEnds(host)
      const bot = botOnAgent(this.botOf(group.botId), botAgentOf(agent))
      await startBotSession(this.runtime, bot, {
        sessionId,
        background: true,
        actsFor: { actsFor: [...OWNER_ACTS_FOR] },
        userConversationName: title(group.question),
        message: { text: prompt, clientMessageId }
      })
      const model = host.deps.store.getRecord(sessionId)?.options?.model
      if (model) {
        this.store.updateAnswer(groupId, sessionId, (current) => ({ ...current, model }))
      }
      let polling = false
      poll = setInterval(() => {
        if (polling) {
          return
        }
        polling = true
        void this.progress(host, groupId, send).finally(() => {
          polling = false
        })
      }, POLL_MS)
      const timedOut = new Promise<'timed_out'>((resolve) => {
        timer = setTimeout(() => resolve('timed_out'), MULTI_ANSWER_ANSWER_LIMIT_MS)
      })
      const ended = await Promise.race([watch.next(send), timedOut])
      await this.progress(host, groupId, send)
      if (ended === 'timed_out') {
        await botTurns.stop(sessionId).catch(() => undefined)
        finish({ status: 'failed', error: 'timeout' })
      } else if (active.stopRequested) {
        finish({ status: 'stopped' })
      } else if ('unavailable' in ended) {
        finish({ status: 'failed', error: 'unavailable' })
      } else if (ended.outcome === 'success') {
        finish({ status: 'done' })
      } else if (ended.outcome === 'cancellation') {
        finish({ status: 'stopped' })
      } else {
        const cut = await (await host.journalReads(sessionId)).usageLimitCut().catch(() => null)
        finish({
          status: 'failed',
          ...(cut ? { usageLimited: true as const } : {}),
          error: (ended.error ?? ended.message ?? '').slice(0, 500) || 'failed'
        })
      }
    } catch (error) {
      console.warn('[bots] multi-answer run failed', error)
      finish(
        active.stopRequested
          ? { status: 'stopped' }
          : {
              status: 'failed',
              error: error instanceof Error ? error.message.slice(0, 500) : 'failed'
            }
      )
    } finally {
      clearInterval(poll)
      clearTimeout(timer)
      watch?.dispose()
      this.active.delete(sessionId)
      void this.releaseIfReadOnly(sessionId)
    }
  }

  private async progress(
    host: Awaited<ReturnType<typeof requireStructuredHost>>,
    groupId: string,
    send: BotRunSend
  ): Promise<void> {
    const read = await readAnswerProgress(host, send)
    if (!read) {
      return
    }
    this.store.updateAnswer(groupId, send.sessionId, (current) =>
      current.text === read.text && current.blocked === read.blocked
        ? current
        : { ...current, ...read }
    )
  }

  private async releaseIfReadOnly(sessionId: string): Promise<void> {
    if (!this.store.isReadOnlySession(sessionId)) {
      return
    }
    const host = await requireStructuredHost(this.runtime).catch(() => null)
    await host?.releaseIdleSession(sessionId).catch(() => undefined)
  }

  stop(groupId: string, agent: string): void {
    const answer = this.store.get(groupId)?.answers.find((entry) => entry.agent === agent)
    const active = answer && this.active.get(answer.sessionId)
    if (!answer || !active) {
      return
    }
    active.stopRequested = true
    void botTurns.stop(answer.sessionId).catch(() => undefined)
  }

  /** Asks the same question again on a fresh read-only conversation; the old one is closed. */
  async retry(groupId: string, agent: string, history: string): Promise<void> {
    const group = this.store.get(groupId)
    const old = group?.answers.find((entry) => entry.agent === agent)
    if (!group || !old || old.status === 'running' || !multiAnswerPending(group)) {
      throw new MultiAnswerRefusal('retry_refused')
    }
    const sessionId = randomUUID()
    this.store.update(groupId, (current) => ({
      ...current,
      answers: current.answers.map((entry) =>
        entry.agent === agent
          ? {
              agent,
              sessionId,
              status: 'running' as const,
              text: '',
              startedAt: Date.now(),
              blocked: 0
            }
          : entry
      )
    }))
    void closeReplacedBotChat(this.runtime, old.sessionId).catch(() => undefined)
    void this.run(groupId, sessionId, agent, this.promptOf(group, history))
  }

  /** Continues with one answer: its conversation becomes an ordinary chat tab, with normal permissions. */
  async pick(groupId: string, agent: string): Promise<MultiAnswerGroup> {
    const group = this.store.get(groupId)
    const answer = group?.answers.find((entry) => entry.agent === agent)
    if (!group || !answer || !multiAnswerPending(group)) {
      throw new MultiAnswerRefusal('pick_refused')
    }
    if (answer.status !== 'done' && answer.status !== 'stopped') {
      throw new MultiAnswerRefusal('answer_not_ready')
    }
    const bot = botOnAgent(this.botOf(group.botId), botAgentOf(agent))
    for (const entry of group.answers) {
      if (entry.agent !== agent && entry.status === 'running') {
        this.stop(group.id, entry.agent)
      }
    }
    // Written first: from here its next launch is no read-only one.
    this.store.update(groupId, (current) => ({
      ...current,
      picked: { agent, continuedSessionId: answer.sessionId, pickedAt: Date.now() }
    }))
    const host = await requireStructuredHost(this.runtime)
    // Stops the read-only agent process; sending again relaunches it with the chat's own permissions.
    await host.releaseIdleSession(answer.sessionId, true).catch(() => undefined)
    await showBotSessionTab(this.runtime.parts.chats, bot, answer.sessionId, { activate: true })
    const picked = this.store.get(groupId)
    if (!picked) {
      throw new MultiAnswerRefusal('pick_refused')
    }
    return picked
  }

  cancel(groupId: string): void {
    const group = this.store.get(groupId)
    if (!group || !multiAnswerPending(group)) {
      return
    }
    for (const answer of group.answers) {
      this.stop(group.id, answer.agent)
    }
    this.store.update(groupId, (current) => ({ ...current, cancelled: true as const }))
  }
}
