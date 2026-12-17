import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
import {
  TUI_AGENT_AUTO_PICK_ORDER,
  isTuiAgentEnabled
} from '../agent-launch/catalog/tui-agent-selection'
import { getCommitMessageAgentSpec } from '../source-control/ai/generation/commit-message-agent-spec'

// Only these text-task runners can switch every tool off; the rest keep read tools, which a document could abuse.
const TOOL_FREE_TRANSLATE_AGENTS: ReadonlySet<TuiAgent> = new Set<TuiAgent>([
  'claude',
  'antigravity'
])

export function isTranslateAgent(agent: TuiAgent): boolean {
  return TOOL_FREE_TRANSLATE_AGENTS.has(agent) && getCommitMessageAgentSpec(agent) !== undefined
}

export function listTranslateAgents(
  installed: readonly TuiAgent[],
  disabled?: Iterable<unknown> | null
): TuiAgent[] {
  const disabledList = disabled ? [...disabled] : []
  return TUI_AGENT_AUTO_PICK_ORDER.filter(
    (agent) =>
      installed.includes(agent) && isTranslateAgent(agent) && isTuiAgentEnabled(agent, disabledList)
  )
}

/** The remembered pick if still usable, else the active default AI, else the first usable one. */
export function resolveTranslateAgent(input: {
  remembered: TuiAgent | null | undefined
  explicit?: TuiAgent | null
  defaultAgent: TuiAgent | 'blank' | null | undefined
  available: readonly TuiAgent[]
}): TuiAgent | null {
  const { available } = input
  const wanted = input.explicit ?? input.remembered
  if (wanted && available.includes(wanted)) {
    return wanted
  }
  if (
    input.defaultAgent &&
    input.defaultAgent !== 'blank' &&
    available.includes(input.defaultAgent)
  ) {
    return input.defaultAgent
  }
  return available[0] ?? null
}
