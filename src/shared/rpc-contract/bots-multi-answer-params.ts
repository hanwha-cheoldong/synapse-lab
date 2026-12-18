import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { MULTI_ANSWER_MAX_AGENTS, MULTI_ANSWER_QUESTION_MAX_CHARS } from '../bots/bot-multi-answer'
import { requiredString } from './rpc-param-primitives'

const history = () => z.string().max(80_000).optional()

export const BotMultiAnswerState = lazyZodSchema(() =>
  z.object({ botId: requiredString('Missing bot id') })
)

export const BotMultiAnswerStart = lazyZodSchema(() =>
  z.object({
    botId: requiredString('Missing bot id'),
    chatSessionId: requiredString('Missing chat id'),
    question: z.string().trim().min(1).max(MULTI_ANSWER_QUESTION_MAX_CHARS),
    history: history(),
    agents: z
      .array(z.string().min(1).max(64))
      .min(1)
      .max(MULTI_ANSWER_MAX_AGENTS + 1)
  })
)

export const BotMultiAnswerAct = lazyZodSchema(() =>
  z.object({
    botId: requiredString('Missing bot id'),
    groupId: requiredString('Missing group id'),
    agent: requiredString('Missing agent'),
    history: history()
  })
)

export const BotMultiAnswerCancel = lazyZodSchema(() =>
  z.object({ botId: requiredString('Missing bot id'), groupId: requiredString('Missing group id') })
)
