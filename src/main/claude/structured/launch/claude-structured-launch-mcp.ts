// The MCP servers one chat launch actually hands to Claude Code.
import { forgetClaudeNeedsAuth } from '../../configuration/claude-needs-auth-cache'
import { deliverHostMcpServers } from '../../../mcp-servers/session-host-mcp-delivery'
import { claudeOwnServerNames } from '../../../bots/tools/bot-tools-claude'
import type { SessionMcpTools } from '../../../mcp-servers/session-mcp-tools'
import type { ClaudeCliLaunch } from '../../cli-capabilities/claude-cli-flag-support'
import {
  gateClaudeSavedKeyServers,
  type ClaudeSavedKeyCliSupport
} from './claude-mcp-saved-key-gate'

export async function claudeLaunchMcpServers(
  support: ClaudeSavedKeyCliSupport | undefined,
  launch: ClaudeCliLaunch,
  chat: { sessionId: string; configHome: string; refused: boolean },
  tools: SessionMcpTools
): ReturnType<typeof gateClaudeSavedKeyServers> {
  // Refused, no host server reaches Claude, so none is recorded as Orca's or leaks its token.
  const offered = chat.refused ? tools.beside(tools.hostNames).tools : tools
  // The host list's servers the launch account's own Claude config doesn't already name.
  const delivered = await deliverHostMcpServers(chat.sessionId, 'Claude Code', offered, () =>
    claudeOwnServerNames(launch.env.CLAUDE_CONFIG_DIR?.trim() || null, launch.cwd)
  )
  const gate = await gateClaudeSavedKeyServers(support, launch, delivered)
  if (!chat.refused) {
    void forgetClaudeNeedsAuth(
      chat.configHome,
      gate.tools.servers.map((server) => server.name)
    )
  }
  return gate
}
