import type { Options as ClaudeAgentSdkOptions } from '@anthropic-ai/claude-agent-sdk'
import { CHAT_REPLY_LANGUAGE_INSTRUCTION } from '../../../../shared/agent-session/chat-reply-language-instruction'
import { claudeServerConfigs } from '../../../bots/tools/bot-tools-claude'
import { botToolsOffInstruction } from '../../../bots/tools/bot-launch-tools'
import type { SessionMcpTools } from '../../../mcp-servers/session-mcp-tools'
import type { ReadOnlySessionMode } from '../../../bots/bot-look-around-policy'
import {
  linkedSkillsSection,
  type LinkedSkills
} from '../../../native-chat/native-chat-skill-roots'
import {
  type ClaudeReadOnlyOptions,
  claudeReadOnlyOptions
} from '../../claude-structured-read-only-options'
import type { StructuredAgentLaunchBasis } from '../../../runtime/agent-session/launch/structured-agent-launch-composition'
import { claudeLookAroundSuggestServer } from './claude-look-around-suggest-server'
import type { ClaudeLaunchFlags } from './claude-structured-launch-flags'
import { claudeManagedMcpPresent } from '../../configuration/claude-managed-settings-file'

/** What a chat adds over the base launch: its instructions, a read-only session's limits, and a
 *  bot's own tools on top of the owner's (a read-only session gets none, nor one whose managed
 *  settings refused them). */
export async function claudeBotSessionOptions(
  basis: {
    instructions(linkedSkills?: string | null): Promise<string | null>
    readOnly?: ReadOnlySessionMode | null
    suggest?: StructuredAgentLaunchBasis['suggest']
  },
  linked: LinkedSkills,
  tools: SessionMcpTools,
  { refused, mcpServersDelivery }: Pick<ClaudeLaunchFlags, 'refused' | 'mcpServersDelivery'>,
  managedMcpPresent: () => Promise<boolean> = claudeManagedMcpPresent,
  /** Servers left out because this CLI can't take their saved values. */
  withheld: readonly string[] = []
): Promise<
  Pick<ClaudeAgentSdkOptions, 'systemPrompt' | 'mcpServers' | 'mcpServersDelivery'> &
    ClaudeReadOnlyOptions
> {
  // Claude loads every linked project's skills, so the section lists none as unloaded.
  const own = await basis.instructions(linkedSkillsSection(linked, []))
  // Managed settings that refuse --mcp-config would stop Claude starting; it starts without them.
  const toolsOff = tools.servers.length > 0 && refused.mcpConfig
  // Only a bot's own tools are announced off; the host list's go quietly (its settings page says why).
  const ownOff = toolsOff && tools.servers.length > tools.hostNames.size
  const off = ownOff
    ? botToolsOffInstruction("your organization's Claude Code managed settings refuse them")
    : // A read-only session never had them to lose.
      withheld.length > 0 && !basis.readOnly
      ? `These MCP servers are not connected in this session because the Claude Code version here can't take their saved keys: ${withheld.join(', ')}. Don't say you have them or try to use them.`
      : null
  const instructions = off ? [own, off].filter(Boolean).join('\n\n') : own
  return {
    // This replaces the base launch's systemPrompt, so the reply language is carried over.
    ...(instructions
      ? {
          systemPrompt: {
            type: 'preset',
            preset: 'claude_code',
            append: `${CHAT_REPLY_LANGUAGE_INSTRUCTION}\n\n${instructions}`
          }
        }
      : {}),
    ...(basis.readOnly
      ? claudeReadOnlyOptions(basis.readOnly, {
          // Only reply-only runs ask for strict MCP, so only they need the check.
          managedMcp: basis.readOnly === 'reply-only' && (await managedMcpPresent())
        })
      : {}),
    ...(tools.servers.length > 0 && !toolsOff
      ? { mcpServers: await claudeServerConfigs(tools.servers), mcpServersDelivery }
      : {}),
    // Sent over the session's pipe, never as --mcp-config, so managed settings can't refuse the flag.
    ...(basis.suggest ? { mcpServers: await claudeLookAroundSuggestServer(basis.suggest) } : {})
  }
}
