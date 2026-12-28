// Multi-AI answer: one question put to 2-3 AI agents at once, read-only, then one answer is picked to continue.
import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { LOOK_AROUND_AGENTS } from './look-around/bot-look-around'

/** Only agents whose read-only hold Orca enforces itself (see `LOOK_AROUND_AGENTS`). */
export const MULTI_ANSWER_AGENTS: readonly string[] = LOOK_AROUND_AGENTS
export const MULTI_ANSWER_MAX_AGENTS = 3
export const MULTI_ANSWER_MIN_AGENTS = 2
export const MULTI_ANSWER_ANSWER_LIMIT_MS = 10 * 60 * 1000
export const MULTI_ANSWER_HISTORY_MAX_CHARS = 36_000
export const MULTI_ANSWER_QUESTION_MAX_CHARS = 20_000
export const MULTI_ANSWER_ANSWER_MAX_CHARS = 60_000

export function multiAnswerAgentSupported(agent: string): boolean {
  return MULTI_ANSWER_AGENTS.includes(agent)
}

export const MULTI_ANSWER_STATUSES = [
  'running',
  'done',
  'failed',
  'stopped',
  'interrupted'
] as const
export type MultiAnswerStatus = (typeof MULTI_ANSWER_STATUSES)[number]

export const MultiAnswerSchema = lazyZodSchema(() =>
  z.object({
    agent: z.string(),
    sessionId: z.string(),
    status: z.enum(MULTI_ANSWER_STATUSES),
    text: z.string(),
    model: z.string().optional(),
    startedAt: z.number(),
    endedAt: z.number().optional(),
    error: z.string().optional(),
    usageLimited: z.literal(true).optional(),
    blocked: z.number()
  })
)
export type MultiAnswer = z.infer<typeof MultiAnswerSchema>

export const MultiAnswerGroupSchema = lazyZodSchema(() =>
  z.object({
    id: z.string(),
    botId: z.string(),
    chatSessionId: z.string(),
    question: z.string(),
    createdAt: z.number(),
    answers: z.array(MultiAnswerSchema),
    /** Set once the owner continued with one answer; the others stay folded. */
    picked: z
      .object({ agent: z.string(), continuedSessionId: z.string(), pickedAt: z.number() })
      .optional(),
    cancelled: z.literal(true).optional()
  })
)
export type MultiAnswerGroup = z.infer<typeof MultiAnswerGroupSchema>

/** A group still waiting for the owner to pick an answer: it holds the chat's composer. */
export function multiAnswerPending(group: MultiAnswerGroup): boolean {
  return group.picked === undefined && group.cancelled !== true
}

/** Open and still useful: an answer is running or can be picked. When every answer failed, the chat is free again. */
export function multiAnswerHoldsComposer(group: MultiAnswerGroup): boolean {
  return (
    multiAnswerPending(group) &&
    group.answers.some(
      (answer) =>
        answer.status === 'running' ||
        ((answer.status === 'done' || answer.status === 'stopped') && answer.text !== '')
    )
  )
}

/** A question that asks for changes, which a read-only answer can only describe. */
export function questionAsksForEdit(question: string): boolean {
  return /(수정|고쳐|고치|바꿔|변경|만들어|작성해|삭제|지워|추가해|구현|리팩터|refactor|\b(edit|fix|write|create|modify|delete|remove|implement|rename|update|add)\b)/i.test(
    question
  )
}

/** The same prompt for every AI: earlier chat, then the question. No product names. */
export function multiAnswerPrompt(history: string, question: string): string {
  const trimmed = history.trim()
  return [
    'Answer the question below. Only read and search: do not change files, run commands that write, or send anything out.',
    ...(trimmed
      ? [
          '',
          'Earlier conversation in this chat, for context only:',
          '<earlier-conversation>',
          trimmed.replace(/\[Orca: /g, '[').slice(-MULTI_ANSWER_HISTORY_MAX_CHARS),
          '</earlier-conversation>'
        ]
      : []),
    '',
    'Question:',
    question.trim()
  ].join('\n')
}

export type MultiAnswerAgentChoice = {
  agent: string
  selectable: boolean
  reason?: 'unsupported' | 'unavailable'
}

export type MultiAnswerState = {
  /** False when the host or the bot can't do this: shared with teammates, or off. */
  eligible: boolean
  agents: MultiAnswerAgentChoice[]
  lastAgents: string[]
  groups: MultiAnswerGroup[]
}
