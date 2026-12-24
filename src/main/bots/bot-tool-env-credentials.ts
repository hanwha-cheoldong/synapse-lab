import {
  botToolCredentialsReader,
  type BotToolEnvCredential,
  type BotToolSavedCredential
} from './bot-tool-credentials'
import { sealEntry, type Entry, type Slot } from './bot-tool-credential-envelope'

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

export function envEntryOf(entry: Entry | null): BotToolEnvCredential | null {
  return entry?.kind === 'env' ? { command: entry.command, env: { ...entry.env } } : null
}

/** One command server's saved environment variables, or null when absent or not an env entry. */
export function readBotToolEnv(folder: string, id: string): BotToolEnvCredential | null {
  return botToolCredentialsReader(folder).env(id)
}

/** Environment variable names only, for an editor that shows which values are saved. */
export function botToolCredentialEnvNames(folder: string, id: string): string[] {
  const reader = botToolCredentialsReader(folder)
  const saved = reader.env(id)
  return saved ? Object.keys(saved.env) : []
}
