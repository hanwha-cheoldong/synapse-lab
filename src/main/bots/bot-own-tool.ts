import { botToolDetail, type BotOwnTool, type BotToolServer } from '../../shared/bot-tools'
import { botToolCredentialsReader, type BotToolCredentialsReader } from './bot-tool-credentials'
import { readBotToolCredentialsReader } from './bot-tool-credentials-async'
import { knownLostBotToolLogins, type BotToolLostLoginFix } from './tool-oauth/bot-tool-lost-login'
import { botToolSignInStatusOf } from './tool-oauth/bot-tool-oauth-tokens'

/** `folder` is the bot's home, where a tool Orca signs in to has its sign-in. */
export function botOwnTool(server: BotToolServer, folder: string): BotOwnTool {
  return ownTool(server, botToolCredentialsReader(folder), false)
}

/**
 * `botOwnTool` for every server, from one read of the credential store. `unreadable`: a saved entry
 * that doesn't open here reads as a lost sign-in, for a list whose sign-in can replace it.
 */
export function botOwnTools(
  servers: readonly BotToolServer[],
  folder: string,
  { unreadable = false }: { unreadable?: boolean } = {}
): BotOwnTool[] {
  const reader = botToolCredentialsReader(folder)
  return servers.map((server) => ownTool(server, reader, unreadable))
}

/**
 * `botOwnTools` for a tools list: a tool whose saved login is lost says how to replace it, as its
 * server last answered; the list never waits on a server. `unreadable` as in `botOwnTools`, so an
 * entry that doesn't open here reads as lost whatever the server answered (a key server is also
 * `keyMissing`), and Sign out and re-entering its values don't wait on that answer.
 */
export async function listedBotOwnTools(
  servers: readonly BotToolServer[],
  folder: string,
  { unreadable = false }: { unreadable?: boolean } = {}
): Promise<BotOwnTool[]> {
  const reader = await readBotToolCredentialsReader(folder, servers)
  const lost = knownLostBotToolLogins(reader, servers, folder)
  return servers.map((server) => ownTool(server, reader, unreadable, lost))
}

function ownTool(
  server: BotToolServer,
  reader: BotToolCredentialsReader,
  unreadable: boolean,
  lost: ReadonlyMap<string, BotToolLostLoginFix> = new Map()
): BotOwnTool {
  const credential = 'url' in server ? server.credential : undefined
  const fix = credential ? lost.get(credential) : undefined
  const signIn = credential
    ? (botToolSignInStatusOf(reader.oauth(credential)) ??
      (unreadable && reader.unreadable(credential)
        ? ({ state: 'lost', unreadable: true } as const)
        : fix === 'sign-in'
          ? ({ state: 'lost' } as const)
          : null))
    : null
  return {
    name: server.name,
    detail: botToolDetail(server),
    // A tool with saved values or Orca's own sign-in goes through Orca's relay; its CLI never signs in.
    remote: 'url' in server && !server.credential,
    ...(signIn ? { signIn } : {}),
    ...(fix === 'key' ? { keyMissing: true as const } : {})
  }
}
