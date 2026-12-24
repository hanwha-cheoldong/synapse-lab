import type { BotToolServer } from '../../shared/bot-tools'

/** True unless the server has an Orca OAuth fingerprint (`['oauth', url, grant]`) with `grant === 0`. */
export function isLaunchServerAuthenticated(
  server: BotToolServer,
  credentials: ReadonlyMap<string, unknown>
): boolean {
  const fp = 'url' in server && server.credential ? credentials.get(server.credential) : undefined
  return !Array.isArray(fp) || fp[0] !== 'oauth' || (typeof fp[2] === 'number' && fp[2] > 0)
}
