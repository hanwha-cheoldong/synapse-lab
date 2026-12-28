import type { BotToolServer } from '../../shared/bot-tools'

/** True unless the server has an Orca OAuth fingerprint (`['oauth', url, grant]`) with `grant === 0`. */
export function isLaunchServerAuthenticated(
  server: BotToolServer,
  credentials: ReadonlyMap<string, unknown>
): boolean {
  const fp = 'url' in server && server.credential ? credentials.get(server.credential) : undefined
  return !Array.isArray(fp) || fp[0] !== 'oauth' || (typeof fp[2] === 'number' && fp[2] > 0)
}

/** Servers holding saved environment variables or headers; an Orca sign-in is neither. */
export function savedValueServerNames(
  servers: readonly BotToolServer[],
  credentials: ReadonlyMap<string, unknown>
): string[] {
  return servers.flatMap((server) => {
    const saved = server.credential ? credentials.get(server.credential) : null
    const sealed = Boolean(saved) && !(Array.isArray(saved) && saved[0] === 'oauth')
    const keyed =
      'url' in server
        ? sealed
        : Boolean(server.credential) || Object.keys(server.env ?? {}).length > 0
    return keyed ? [server.name] : []
  })
}
