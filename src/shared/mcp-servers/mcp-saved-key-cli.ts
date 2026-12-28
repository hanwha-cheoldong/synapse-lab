// What people read when this host's Claude Code can't safely be given servers with saved values.
import type { NativeChatTextBlock } from '../native-chat/native-chat-types'
import { englishTranslate, type CopyTranslate } from '../i18n/english-translate'

export const MCP_CLI_WITHHELD_FRAME_KIND = 'notice:mcp-cli-withheld'

/** `current` is absent when the version couldn't be checked. */
export type McpCliShortfall = { required: string; current?: string }

export type McpCliWithheldNotice = McpCliShortfall & { servers: string[] }

/** A chat's line about the servers it started without. */
export function mcpCliWithheldText(
  { servers, required, current }: McpCliWithheldNotice,
  t: CopyTranslate = englishTranslate
): string {
  const values = { servers: servers.join(', '), required, current }
  return current === undefined
    ? t(
        'components.native-chat.notices.mcpCliUnverified',
        'Not connected: {{servers}}. Couldn’t check the Claude Code version on this host, and servers with saved keys need {{required}} or later. Check it with claude --version, then start a new chat.',
        values
      )
    : t(
        'components.native-chat.notices.mcpCliOutdated',
        'Not connected: {{servers}}. Claude Code {{current}} on this host is too old for servers with saved keys, which need {{required}} or later. Update it with claude update, then start a new chat.',
        values
      )
}

/** A server's compact list-row line. */
export function mcpCliShortfallShortText(
  { current }: McpCliShortfall,
  t: CopyTranslate = englishTranslate
): string {
  return current === undefined
    ? t('bots.tools.cliUnverifiedShort', 'Not connected · Check Claude Code version')
    : t('bots.tools.cliOutdatedShort', 'Not connected · Update Claude Code')
}

/** A server's own settings line. */
export function mcpCliShortfallText(
  { required, current }: McpCliShortfall,
  t: CopyTranslate = englishTranslate
): string {
  return current === undefined
    ? t(
        'bots.tools.cliUnverified',
        'Not connected: couldn’t check the Claude Code version on this host, and servers with saved keys need {{required}} or later. Check it with claude --version, then start a new chat.',
        { required }
      )
    : t(
        'bots.tools.cliOutdated',
        'Not connected: Claude Code {{current}} on this host is too old for servers with saved keys, which need {{required}} or later. Update it with claude update, then start a new chat.',
        { current, required }
      )
}

export function readMcpCliWithheldFrame(
  frame: NativeChatTextBlock['providerFrame']
): McpCliWithheldNotice | null {
  if (
    frame?.provider !== 'orca' ||
    frame.kind !== MCP_CLI_WITHHELD_FRAME_KIND ||
    frame.payload.truncated
  ) {
    return null
  }
  try {
    const value: unknown = JSON.parse(frame.payload.head)
    if (typeof value !== 'object' || value === null) {
      return null
    }
    const servers =
      'servers' in value && Array.isArray(value.servers)
        ? value.servers.filter((name): name is string => typeof name === 'string')
        : []
    const required = 'required' in value ? value.required : null
    const current = 'current' in value ? value.current : undefined
    if (servers.length === 0 || typeof required !== 'string') {
      return null
    }
    return { servers, required, ...(typeof current === 'string' ? { current } : {}) }
  } catch {
    return null
  }
}
