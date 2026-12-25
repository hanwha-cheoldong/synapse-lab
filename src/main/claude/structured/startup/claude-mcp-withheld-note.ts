// The chat's line naming the servers it started without. One id per chat: a later start revises it.
import { AGENT_SESSION_TURN_NOTICE_PRESENTATION } from '../../../../shared/agent-session/journal/agent-session-turn-notice'
import type { AgentJournalPlainStatusItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import {
  MCP_CLI_WITHHELD_FRAME_KIND,
  mcpCliWithheldText,
  type McpCliWithheldNotice
} from '../../../../shared/mcp-servers/mcp-saved-key-cli'
import {
  boundPayload,
  PROVIDER_FRAME_PAYLOAD_LIMITS
} from '../../../native-chat/agent-session-journal/item-lifecycle/journal-payload-bounds'

export const CLAUDE_MCP_WITHHELD_NOTE_ID = {
  provider: 'orca',
  clientMessageId: 'mcp-cli-withheld'
} as const

export function claudeMcpWithheldRow(notice: McpCliWithheldNotice): AgentJournalPlainStatusItem {
  return {
    kind: 'status',
    text: mcpCliWithheldText(notice),
    tone: 'notice',
    presentation: AGENT_SESSION_TURN_NOTICE_PRESENTATION,
    providerFrame: {
      provider: 'orca',
      kind: MCP_CLI_WITHHELD_FRAME_KIND,
      payload: boundPayload(JSON.stringify(notice), PROVIDER_FRAME_PAYLOAD_LIMITS)
    }
  }
}
