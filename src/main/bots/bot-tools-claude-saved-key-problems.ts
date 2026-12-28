// Why a server with saved values says it isn't connected when this host's Claude Code can't take them.
import type { BotToolProblem, BotToolServer } from '../../shared/bot-tools'
import { mcpCliShortfallText } from '../../shared/mcp-servers/mcp-saved-key-cli'
import { claudeCliFlagSupport } from '../claude/cli-capabilities/claude-cli-flag-support'
import {
  claudeSavedKeyShortfall,
  type ClaudeSavedKeyCliSupport
} from '../claude/structured/launch/claude-mcp-saved-key-gate'
import type { readBotToolCredentialsReader } from './tools/bot-tool-credentials-async'
import { hasBotToolsCli, type BotToolsHome } from './tools/bot-tools-home'

export async function claudeSavedKeyProblems(
  cli: BotToolsHome,
  servers: readonly BotToolServer[],
  reader: Pick<Awaited<ReturnType<typeof readBotToolCredentialsReader>>, 'oauth'>,
  support: ClaudeSavedKeyCliSupport = claudeCliFlagSupport
): Promise<Record<string, BotToolProblem>> {
  if (cli.agent !== 'claude' || !hasBotToolsCli(cli)) {
    return {}
  }
  const keyed = servers.filter((server) => {
    const sealed = Boolean(server.credential) && !reader.oauth(server.credential ?? '')
    const inline = 'url' in server ? server.headers : server.env
    return sealed || Object.keys(inline ?? {}).length > 0
  })
  if (keyed.length === 0) {
    return {}
  }
  const shortfall = await claudeSavedKeyShortfall(support, {
    command: cli.command,
    prefixArgs: cli.prefixArgs,
    cwd: cli.folder,
    env: cli.env
  })
  return shortfall
    ? Object.fromEntries(
        keyed.map((server) => [
          server.name,
          {
            kind: 'failed',
            detail: mcpCliShortfallText(shortfall),
            reason: 'cli-version',
            cli: shortfall
          }
        ])
      )
    : {}
}
