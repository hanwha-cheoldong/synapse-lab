import { describe, expect, it } from 'vitest'
import { BotLookAroundStore } from './look-around/bot-look-around-store'
import { BotMultiAnswerStore } from './bot-multi-answer-store'
import type { MultiAnswerGroup } from '../../shared/bots/bot-multi-answer'

const io = () => ({ read: () => null, write: async () => {} })
const asyncIo = () => ({ read: async () => null, write: async () => {} })
const answer = (agent: string, sessionId: string) => ({
  agent,
  sessionId,
  status: 'running' as const,
  text: '',
  startedAt: 1,
  blocked: 0
})
const group: MultiAnswerGroup = {
  id: 'g1',
  botId: 'bot-1',
  chatSessionId: 'chat',
  question: 'q',
  createdAt: 1,
  answers: [answer('claude', 's-claude'), answer('codex', 's-codex')]
}

describe('multi-AI answer sessions are held to reads', () => {
  it('every look-around guard sees them until one is picked, and never the picked one after', () => {
    const answers = new BotMultiAnswerStore(asyncIo())
    const look = new BotLookAroundStore(io(), () => {})
    look.adoptReadOnlySessions((id) => answers.botOfSession(id))
    answers.add(group)
    expect(look.botOfLook('s-claude')).toBe('bot-1')
    expect(look.botOfLook('s-codex')).toBe('bot-1')
    expect(look.botOfLook('chat')).toBeNull()

    answers.update('g1', (current) => ({
      ...current,
      picked: { agent: 'claude', continuedSessionId: 's-claude', pickedAt: 2 }
    }))
    expect(look.botOfLook('s-claude')).toBeNull()
    expect(look.botOfLook('s-codex')).toBe('bot-1')
  })
})
