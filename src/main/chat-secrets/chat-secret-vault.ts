/** The host's sealed keys and the hashes of the per-chat tokens that may ask for them. */
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { errorMessage } from '../../shared/errors/error-message'
import type { SecretSealing, SecretStore } from '../../shared/secure-storage/secret-store'
import { CHAT_SECRET_TTL_MS } from '../../shared/chat-secrets/chat-secret'
import { isRecord } from '../../shared/validation/record'
import { publishChatSecretFile } from './chat-secret-vault-file'
import { ChatSecretStoredChats } from './chat-secret-stored-chats'

export type ChatSecretEntry = {
  /** New for every stored value, so an allow given to an earlier value never covers it. */
  id: string
  chatId: string
  name: string
  sealed: string
  createdAt: number
  expiresAt: number
  messageId?: string
}

type TokenRow = { hash: string; sessionId: string }
type VaultState = { entries: ChatSecretEntry[]; tokens: TokenRow[] }

const VAULT_VERSION = 1
// A chat keeps one agent, plus the ones a restart or switch left running for a moment.
const TOKENS_PER_SESSION = 4
// The file is rewritten at each agent start, so it stays small; the oldest agents lose access.
const TOKENS_MAX = 500
// A clock set back must not stretch a key's life.
const CLOCK_SKEW_MS = 5 * 60_000

export class ChatSecretStorageError extends Error {
  constructor(
    readonly code: 'secure_storage_unavailable' | 'storage_failed',
    message: string
  ) {
    super(message)
  }
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')

export function isChatSecretExpired(entry: ChatSecretEntry, now: number): boolean {
  return now >= entry.expiresAt || now < entry.createdAt - CLOCK_SKEW_MS
}

export class ChatSecretVault {
  private loaded: Promise<VaultState> | null = null
  private writes: Promise<unknown> = Promise.resolve()
  /** Tokens already handed to an agent whose write has not landed yet. */
  private unsavedTokens: TokenRow[] = []

  private readonly storedChats: ChatSecretStoredChats

  constructor(
    private readonly path: string,
    private readonly secretStore: () => SecretStore,
    private readonly now: () => number = Date.now
  ) {
    this.storedChats = new ChatSecretStoredChats(join(dirname(path), 'chats'))
  }

  /** How this host would seal a new key; throws where it could only be kept readable. */
  sealing(): Exclude<SecretSealing, { kind: 'none' }> {
    let sealing: SecretSealing | undefined
    try {
      const store = this.secretStore()
      sealing = store.isEncryptionAvailable() ? store.describeSealing?.() : undefined
    } catch (error) {
      throw new ChatSecretStorageError('secure_storage_unavailable', errorMessage(error))
    }
    if (!sealing || sealing.kind === 'none') {
      throw new ChatSecretStorageError(
        'secure_storage_unavailable',
        sealing?.reason ?? 'This computer has no secure storage for keys.'
      )
    }
    return sealing
  }

  async entries(chatId: string): Promise<ChatSecretEntry[]> {
    return (await this.load()).entries.filter((entry) => entry.chatId === chatId)
  }

  async allEntries(): Promise<readonly ChatSecretEntry[]> {
    return (await this.load()).entries
  }

  /** Stores all or none; a name already there is replaced. `admit` is asked as the write starts. */
  async put(
    chatId: string,
    secrets: readonly { name: string; value: string }[],
    messageId?: string,
    admit: () => boolean = () => true
  ): Promise<ChatSecretEntry[]> {
    this.sealing()
    const createdAt = this.now()
    const added: ChatSecretEntry[] = []
    for (const { name, value } of secrets) {
      const id = randomUUID()
      added.push({
        id,
        chatId,
        name,
        sealed: await this.seal(JSON.stringify({ id, chatId, name, value })),
        createdAt,
        expiresAt: createdAt + CHAT_SECRET_TTL_MS,
        ...(messageId ? { messageId } : {})
      })
    }
    const names = new Set(secrets.map((secret) => secret.name))
    // Marked first: a stored key must never belong to a chat that reads as having none.
    await this.storedChats.add(chatId).catch((error: unknown) => {
      throw new ChatSecretStorageError('storage_failed', errorMessage(error))
    })
    await this.change((state) => {
      if (!admit()) {
        throw new ChatSecretStorageError('storage_failed', 'The chat no longer takes keys.')
      }
      return {
        ...state,
        entries: [
          ...state.entries.filter((entry) => entry.chatId !== chatId || !names.has(entry.name)),
          ...added
        ]
      }
    })
    return added
  }

  async open(entry: ChatSecretEntry): Promise<string> {
    const cipher = Buffer.from(entry.sealed, 'base64')
    const store = this.secretStore()
    const plain = store.decryptStringAsync
      ? await store.decryptStringAsync(cipher)
      : store.decryptString(cipher)
    const payload: unknown = JSON.parse(plain)
    // A sealed blob moved to another chat or name must not open there.
    if (
      !isRecord(payload) ||
      payload.id !== entry.id ||
      payload.chatId !== entry.chatId ||
      payload.name !== entry.name ||
      typeof payload.value !== 'string'
    ) {
      throw new ChatSecretStorageError('storage_failed', 'The stored key could not be read.')
    }
    return payload.value
  }

  async remove(matches: (entry: ChatSecretEntry) => boolean): Promise<number> {
    const before = (await this.load()).entries.filter(matches).length
    if (before > 0) {
      await this.change((state) => ({
        ...state,
        entries: state.entries.filter((entry) => !matches(entry))
      }))
    }
    return before
  }

  /** Drops a deleted chat's keys, after any write already queued. False when the file can't be
   *  read and the chat never stored one. */
  async removeChat(chatId: string): Promise<boolean> {
    await this.writes
    try {
      await this.remove((entry) => entry.chatId === chatId)
    } catch (error) {
      if (await this.storedChats.has(chatId)) {
        throw error
      }
      return false
    }
    await this.storedChats.delete(chatId)
    return true
  }

  /** Drops expired keys and those of chats and sessions that are gone. */
  async purge(live: {
    chat: (chatId: string) => boolean
    session: (sessionId: string) => boolean
  }): Promise<void> {
    const now = this.now()
    const dead = (entry: ChatSecretEntry): boolean =>
      isChatSecretExpired(entry, now) || !live.chat(entry.chatId)
    const state = await this.load()
    if (!state.entries.some(dead) && state.tokens.every((row) => live.session(row.sessionId))) {
      return
    }
    await this.change((current) => ({
      entries: current.entries.filter((entry) => !dead(entry)),
      tokens: current.tokens.filter((row) => live.session(row.sessionId))
    }))
  }

  /** Returns at once: no agent start waits for the disk. */
  issueToken(sessionId: string, onSaveError: (error: unknown) => void): string {
    const token = randomBytes(32).toString('base64url')
    const row = { hash: hashToken(token), sessionId }
    this.unsavedTokens = withToken(this.unsavedTokens, row)
    void this.change((state) => ({ ...state, tokens: withToken(state.tokens, row) })).then(() => {
      this.unsavedTokens = this.unsavedTokens.filter((unsaved) => unsaved !== row)
    }, onSaveError)
    return token
  }

  async tokenSession(token: string): Promise<string | null> {
    const hash = hashToken(token)
    const held =
      this.unsavedTokens.find((row) => row.hash === hash) ??
      (await this.load()).tokens.find((row) => row.hash === hash)
    return held?.sessionId ?? null
  }

  private async seal(plain: string): Promise<string> {
    const store = this.secretStore()
    try {
      const sealed = store.encryptStringAsync
        ? await store.encryptStringAsync(plain)
        : store.encryptString(plain)
      return sealed.toString('base64')
    } catch (error) {
      throw new ChatSecretStorageError('secure_storage_unavailable', errorMessage(error))
    }
  }

  private load(): Promise<VaultState> {
    return (this.loaded ??= readVault(this.path).catch((error: unknown) => {
      this.loaded = null
      throw new ChatSecretStorageError('storage_failed', errorMessage(error))
    }))
  }

  /** Memory follows the file: a change that could not be saved did not happen. */
  private change(apply: (state: VaultState) => VaultState): Promise<void> {
    const next = this.writes.then(async () => {
      const state = apply(await this.load())
      let saved: boolean
      try {
        saved = await publishChatSecretFile(this.path, { version: VAULT_VERSION, ...state })
      } catch (error) {
        throw new ChatSecretStorageError('storage_failed', errorMessage(error))
      }
      if (!saved) {
        throw new ChatSecretStorageError(
          'storage_failed',
          'The key file could not be restricted to this user.'
        )
      }
      this.loaded = Promise.resolve(state)
    })
    this.writes = next.catch(() => undefined)
    return next
  }
}

function withToken(rows: readonly TokenRow[], added: TokenRow): TokenRow[] {
  const own = rows.filter((row) => row.sessionId === added.sessionId)
  const kept = new Set(own.slice(-(TOKENS_PER_SESSION - 1)))
  return [...rows.filter((row) => row.sessionId !== added.sessionId || kept.has(row)), added].slice(
    -TOKENS_MAX
  )
}

async function readVault(path: string): Promise<VaultState> {
  const empty: VaultState = { entries: [], tokens: [] }
  let text: string
  try {
    text = await readFile(path, 'utf8')
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') {
      return empty
    }
    throw error
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    // A torn or foreign file holds nothing readable; keys live a day at most.
    return empty
  }
  if (!isRecord(parsed)) {
    return empty
  }
  if (typeof parsed.version === 'number' && parsed.version > VAULT_VERSION) {
    throw new Error('A newer version of Orca wrote the key file.')
  }
  return {
    entries: Array.isArray(parsed.entries) ? parsed.entries.filter(isEntry) : [],
    tokens: Array.isArray(parsed.tokens) ? parsed.tokens.filter(isTokenRow) : []
  }
}

function isEntry(value: unknown): value is ChatSecretEntry {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.chatId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.sealed === 'string' &&
    typeof value.createdAt === 'number' &&
    typeof value.expiresAt === 'number' &&
    (value.messageId === undefined || typeof value.messageId === 'string')
  )
}

function isTokenRow(value: unknown): value is TokenRow {
  return isRecord(value) && typeof value.hash === 'string' && typeof value.sessionId === 'string'
}
