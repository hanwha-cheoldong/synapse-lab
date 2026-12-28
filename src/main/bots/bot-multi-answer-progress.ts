// What an answer's conversation has said so far, and how many tool calls Orca refused in it.
import { MULTI_ANSWER_ANSWER_MAX_CHARS } from '../../shared/bots/bot-multi-answer'
import { structuredAgentSessionTurnReply } from '../../shared/agent-session/requests/structured-agent-session-turn-reply'
import { structuredAgentSessionSendTurn } from '../../shared/structured-agent-session-send-turn'
import {
  observeStructuredSend,
  type StructuredSendObservationHost
} from '../native-chat/agent-session-wire/delivery/structured-agent-session-send-observation'
import type { BotRunSend } from './runs/bot-run-turn-watch'

/** A read-only refusal as the agent's tool result words it. */
const BLOCKED_MARK = /can only read|no one can give|only replies/i

export async function readAnswerProgress(
  host: StructuredSendObservationHost,
  send: BotRunSend
): Promise<{ text: string; blocked: number } | null> {
  const observed = await observeStructuredSend(host, send).catch(() => null)
  if (!observed) {
    return null
  }
  const placed = structuredAgentSessionSendTurn(observed.journal, send)
  const turn = placed.kind === 'turn' ? placed : placed.kind === 'shared' ? placed.turn : undefined
  if (!turn) {
    return null
  }
  const { items } = observed.journal
  const reply = structuredAgentSessionTurnReply(items, turn.itemId)
  const blocked = items.filter(
    (item) =>
      item.turnScope?.kind === 'turn' &&
      item.turnScope.turnItemId === turn.itemId &&
      item.body.kind === 'tool-call' &&
      item.body.state === 'failed' &&
      BLOCKED_MARK.test(item.body.output?.head ?? '')
  ).length
  return { text: (reply.botProse || reply.prose).slice(0, MULTI_ANSWER_ANSWER_MAX_CHARS), blocked }
}
