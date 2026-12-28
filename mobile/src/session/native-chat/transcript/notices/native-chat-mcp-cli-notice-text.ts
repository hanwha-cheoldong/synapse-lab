import type { McpCliWithheldNotice } from '../../../../../../src/shared/mcp-servers/mcp-saved-key-cli'
import type { Translate } from '../../../../i18n/mobile-i18n'

export function nativeChatMcpCliNoticeText(
  { servers, required, current }: McpCliWithheldNotice,
  t: Translate
): string {
  const values = { servers: servers.join(', '), required, current }
  return current === undefined
    ? t(
        'chat.notice.mcpCliUnverified',
        'Not connected: {{servers}}. Couldn’t check the Claude Code version on this host, and servers with saved keys need {{required}} or later. Check it with claude --version, then start a new chat.',
        values
      )
    : t(
        'chat.notice.mcpCliOutdated',
        'Not connected: {{servers}}. Claude Code {{current}} on this host is too old for servers with saved keys, which need {{required}} or later. Update it with claude update, then start a new chat.',
        values
      )
}
