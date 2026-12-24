import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { BotAgent } from '../../shared/bot-types'
import type { BotToolContext, BotToolServer } from '../../shared/bot-tools'
import {
  getSecretStore,
  hasSecretStore,
  type SecretSealing
} from '../../shared/secure-storage/secret-store'
import type { BotToolSavedCredential } from './bot-tool-credentials'
import { readBotToolEnv } from './bot-tool-env-credentials'
import { botToolsPath } from './bot-tools-path'
import {
  hasInlineEnv,
  hasInlineHeaders,
  readRawBotToolsSnapshot,
  type BotToolsSnapshot
} from './bot-tools-snapshot'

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
  migrate: (snapshot: BotToolsSnapshot) => void
): Promise<BotToolsSnapshot> {
  const snapshot = await readRawBotToolsSnapshot(folder)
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
  return readRawBotToolsSnapshot(folder)
}

export function sameStringRecord(a: unknown, b: Record<string, string>): boolean {
  if (!a || typeof a !== 'object' || Array.isArray(a)) {
    return false
  }
  const prev = a as Record<string, unknown>
  const prevKeys = Object.keys(prev)
  const nextKeys = Object.keys(b)
  return (
    prevKeys.length === nextKeys.length &&
    nextKeys.every((key) => Object.hasOwn(prev, key) && prev[key] === b[key])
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

/** Restores sealed env values onto a command server for launching or editing. */
export function withSavedBotToolEnv(folder: string, server: BotToolServer): BotToolServer {
  if ('url' in server || !server.credential) {
    return server
  }
  const saved = readBotToolEnv(folder, server.credential)
  return saved ? { ...server, env: saved.env } : server
}
