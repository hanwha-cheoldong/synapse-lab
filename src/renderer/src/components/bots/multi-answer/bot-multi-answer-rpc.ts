import { callBotRpc, type BotRef } from '@/lib/bot-hosts'
import type {
  MultiAnswerGroup,
  MultiAnswerState
} from '../../../../../shared/bots/bot-multi-answer'

export const readMultiAnswerState = (bot: BotRef): Promise<MultiAnswerState> =>
  callBotRpc<MultiAnswerState>(bot, 'bots.multiAnswer.state', { botId: bot.id })

export const startMultiAnswer = (
  bot: BotRef,
  input: { chatSessionId: string; question: string; history: string; agents: readonly string[] }
): Promise<{ group: MultiAnswerGroup }> =>
  callBotRpc(bot, 'bots.multiAnswer.start', { botId: bot.id, ...input })

export const actOnMultiAnswer = (
  bot: BotRef,
  action: 'stop' | 'retry' | 'pick',
  input: { groupId: string; agent: string; history?: string }
): Promise<unknown> => callBotRpc(bot, `bots.multiAnswer.${action}`, { botId: bot.id, ...input })

export const cancelMultiAnswer = (bot: BotRef, groupId: string): Promise<unknown> =>
  callBotRpc(bot, 'bots.multiAnswer.cancel', { botId: bot.id, groupId })
