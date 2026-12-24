// A Claude Code not proven to meet the version floor gets no server with saved values.
import type { McpCliShortfall } from '../../../../shared/mcp-servers/mcp-saved-key-cli'
import type { SessionMcpTools } from '../../../mcp-servers/session-mcp-tools'
import {
  CLAUDE_CLI_FLAG_PROBE_KILL_AFTER_MS,
  CLAUDE_MCP_SERVERS_INITIALIZE_DELIVERY,
  type ClaudeCliFlagSupport,
  type ClaudeCliLaunch
} from '../../cli-capabilities/claude-cli-flag-support'
import { claudeVersionReaches } from '../../cli-capabilities/claude-hook-event-versions'

export type ClaudeSavedKeyCliSupport = Pick<ClaudeCliFlagSupport, 'check'> &
  Partial<Pick<ClaudeCliFlagSupport, 'knownVersion' | 'forgetVersion'>>

/** Null when this CLI meets the floor. */
export async function claudeSavedKeyShortfall(
  support: ClaudeSavedKeyCliSupport | undefined,
  launch: ClaudeCliLaunch
): Promise<McpCliShortfall | null> {
  const flag = CLAUDE_MCP_SERVERS_INITIALIZE_DELIVERY
  const required = flag.firstVersion
  if (!support) {
    return { required }
  }
  const check = () => support.check(flag, launch, CLAUDE_CLI_FLAG_PROBE_KILL_AFTER_MS)
  let fact = await check()
  if (fact === 'unsupported') {
    // A version manager's shim keeps its path and mtime across an update, so ask again.
    await support.forgetVersion?.(launch)
    fact = await check()
  }
  if (fact === 'supported') {
    return null
  }
  const current = await support.knownVersion?.(launch)
  return current && !claudeVersionReaches(current, required) ? { required, current } : { required }
}

/** `tools` as this CLI may get them; `withheld` names what it goes without. */
export async function gateClaudeSavedKeyServers(
  support: ClaudeSavedKeyCliSupport | undefined,
  launch: ClaudeCliLaunch,
  tools: SessionMcpTools
): Promise<{
  tools: SessionMcpTools
  withheld: (McpCliShortfall & { servers: string[] }) | null
  /** Set when saved values go along. */
  delivery: 'initialize' | null
}> {
  if (tools.keyedNames.size === 0) {
    return { tools, withheld: null, delivery: null }
  }
  const shortfall = await claudeSavedKeyShortfall(support, launch)
  if (!shortfall) {
    return { tools, withheld: null, delivery: 'initialize' }
  }
  const { tools: kept, skipped } = tools.withoutKeyed()
  return { tools: kept, withheld: { ...shortfall, servers: skipped }, delivery: null }
}
