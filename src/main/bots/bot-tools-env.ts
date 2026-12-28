import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { BotAgent } from '../../shared/bot-types'
import type { BotToolContext, BotToolServer } from '../../shared/bot-tools'
import {
  getSecretStore,
  hasSecretStore,
  type SecretSealing
} from '../../shared/secure-storage/secret-store'
import { readBotToolCredentialsReader } from './tools/bot-tool-credentials-async'
import type { BotToolSavedCredential } from './bot-tool-env-credentials'
import { botToolsPath } from './tools/bot-tools-path'
import { recoverInterruptedBotToolsSave } from './bot-tools-save-recovery'
import { hasInlineEnv, hasInlineHeaders, type BotToolsSnapshot } from './tools/bot-tools-snapshot'

/** How this host currently protects saved tool values, or undefined when unavailable. */
export function botToolSecretSealing(): SecretSealing | undefined {
  return hasSecretStore() ? getSecretStore().describeSealing?.() : undefined
}

export function botToolContextOf(cli: { folder: string; agent: BotAgent }): BotToolContext {
  const secretSealing = botToolSecretSealing()
  return {
    folder: cli.folder,
    platform: process.platform,
    agent: cli.agent,
    ...(secretSealing ? { secretSealing } : {})
  }
}

/** Moves legacy inline header and env values to the credential store when sealing is available. */
export async function readMigratedBotToolsSnapshot(
  folder: string,
  canSeal: boolean,
  readRaw: (folder: string) => Promise<BotToolsSnapshot>,
  migrate: (snapshot: BotToolsSnapshot) => void
): Promise<BotToolsSnapshot> {
  await recoverInterruptedBotToolsSave(folder)
  const snapshot = await readRaw(folder)
  const needsHeaderMove = snapshot.servers.some(hasInlineHeaders)
  const needsEnvMove = snapshot.servers.some(hasInlineEnv)
  if (!needsHeaderMove && !needsEnvMove) {
    return snapshot
  }
  if (!needsHeaderMove && !canSeal) {
    return snapshot
  }
  await mkdir(dirname(botToolsPath(folder)), { recursive: true })
  try {
    migrate(snapshot)
  } catch (error) {
    if (needsHeaderMove) {
      throw error
    }
    console.warn('[bot-tool-credentials] failed to migrate command server env; will retry later')
    return snapshot
  }
  return readRaw(folder)
}

export function sameStringRecord(a: unknown, b: Record<string, string>): boolean {
  if (!a || typeof a !== 'object' || Array.isArray(a)) {
    return false
  }
  const prevEntries = Object.entries(a)
  const nextKeys = Object.keys(b)
  return (
    prevEntries.length === nextKeys.length &&
    prevEntries.every(([key, value]) => Object.hasOwn(b, key) && value === b[key])
  )
}

export function resolveCommandServerForWrite(
  server: Extract<BotToolServer, { command: string }>,
  previous: Record<string, unknown> | undefined,
  canSeal: boolean,
  newId: () => string,
  added: Map<string, BotToolSavedCredential>
): Record<string, unknown> {
  const { env, credential, ...rest } = server
  if (env && Object.keys(env).length > 0) {
    if (!canSeal && previous && sameStringRecord(previous.env, env)) {
      return { ...rest, env }
    }
    const previousId = typeof previous?.credential === 'string' ? previous.credential : undefined
    const id = credential ?? previousId ?? newId()
    added.set(id, { command: server.command, env })
    return { ...rest, credential: id }
  }
  if (env !== undefined) {
    return rest
  }
  return { ...rest, ...(credential ? { credential } : {}) }
}

export function resolveUrlServerForWrite(
  server: Extract<BotToolServer, { url: string }>,
  previous: Record<string, unknown> | undefined,
  rename: { from: string; to: string } | undefined,
  replaceSignInWithHeaders: boolean,
  saved: { oauth: (id: string) => { url: string } | null },
  newId: () => string,
  added: Map<string, BotToolSavedCredential>,
  signIns: Map<string, string>
): Record<string, unknown> {
  const { headers, credential, ...rest } = server
  const checked =
    rename?.to === server.name ||
    previous?.url !== server.url ||
    previous?.credential !== credential ||
    Object.keys(headers ?? {}).length > 0
  const signIn = credential && checked ? saved.oauth(credential) : null
  if (signIn && signIn.url !== server.url) {
    const id = newId()
    signIns.set(id, server.url)
    return { ...rest, credential: id }
  }
  if (headers && Object.keys(headers).length > 0) {
    const previousId = typeof previous?.credential === 'string' ? previous.credential : undefined
    const reusablePreviousId =
      previousId && !(replaceSignInWithHeaders && saved.oauth(previousId)) ? previousId : undefined
    const id = credential ?? reusablePreviousId ?? newId()
    added.set(id, { url: server.url, headers })
    return { ...rest, credential: id }
  }
  return { ...rest, ...(credential ? { credential } : {}) }
}

/** Reads saved headers (sync) or env (async) before editing a stored server. */
export async function withSavedBotToolSecrets(
  folder: string,
  server: BotToolServer,
  withHeaders: (folder: string, server: BotToolServer) => BotToolServer
): Promise<BotToolServer> {
  return 'url' in server ? withHeaders(folder, server) : withSavedBotToolEnv(folder, server)
}

/** Reads a command server's sealed env off the event loop for launching or editing. */
export async function withSavedBotToolEnv(
  folder: string,
  server: BotToolServer
): Promise<BotToolServer> {
  if ('url' in server || !server.credential) {
    return server
  }
  const reader = await readBotToolCredentialsReader(folder, [server])
  const saved = reader.env(server.credential)
  return saved ? { ...server, env: saved.env } : server
}

/** Reads a named command server's sealed env asynchronously before editing it. */
export async function readCommandServerForEdit(
  folder: string,
  name: string
): Promise<BotToolServer | undefined> {
  let raw: unknown
  try {
    raw = JSON.parse(await readFile(botToolsPath(folder), 'utf8'))
  } catch {
    return undefined
  }
  const servers =
    raw && typeof raw === 'object' && 'servers' in raw && Array.isArray(raw.servers)
      ? raw.servers
      : []
  const found = servers.find(
    (entry): entry is BotToolServer =>
      Boolean(entry) && typeof entry === 'object' && 'name' in entry && entry.name === name
  )
  return found ? withSavedBotToolEnv(folder, found) : undefined
}
