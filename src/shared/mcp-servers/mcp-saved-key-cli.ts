// What people read when this host's Claude Code can't safely be given servers with saved values.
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
