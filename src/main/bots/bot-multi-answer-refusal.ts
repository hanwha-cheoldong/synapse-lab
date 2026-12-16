import { isBotAgent, type BotAgent } from '../../shared/bot-types'

export class MultiAnswerRefusal extends Error {}

export function botAgentOf(agent: string): BotAgent {
  if (!isBotAgent(agent)) {
    throw new MultiAnswerRefusal('agent_unavailable')
  }
  return agent
}

export function title(question: string): string {
  const line = question.trim().split('\n')[0] ?? ''
  return line.length > 40 ? `${line.slice(0, 40)}…` : line
}
