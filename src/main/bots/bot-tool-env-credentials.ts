import type { Entry, Slot } from './tools/bot-tool-credential-envelope'
import { sealEntry } from './tools/bot-tool-credential-envelope'

export type BotToolCredential = {
  url: string
  headers: Record<string, string>
  source?: string
}

/** Saved environment variables for a command-run MCP server. */
export type BotToolEnvCredential = {
  command: string
  env: Record<string, string>
}

export type BotToolSavedCredential = BotToolCredential | BotToolEnvCredential

export function envEntryOf(entry: Entry | null): BotToolEnvCredential | null {
  return entry?.kind === 'env' ? { command: entry.command, env: { ...entry.env } } : null
}

export function hasSavedSecretValue(credential: BotToolSavedCredential): boolean {
  return 'env' in credential
    ? Object.keys(credential.env).length > 0
    : Object.keys(credential.headers).length > 0
}

export function sealSavedCredential(
  folder: string,
  id: string,
  credential: BotToolSavedCredential
): Slot {
  if ('env' in credential) {
    return sealEntry(folder, id, {
      kind: 'env',
      command: credential.command,
      env: { ...credential.env }
    })
  }
  const headers = { ...credential.headers }
  return sealEntry(
    folder,
    id,
    credential.source
      ? { kind: 'source', url: credential.url, source: credential.source, headers }
      : { kind: 'headers', url: credential.url, headers }
  )
}
