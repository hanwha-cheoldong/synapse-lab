/** Messages the user cancelled, kept apart from the vault so their keys stay unusable while it
 *  can't be written, and after a restart. */
import { readFile } from 'node:fs/promises'
import { CHAT_SECRET_TTL_MS } from '../../shared/chat-secrets/chat-secret'
import { isRecord } from '../../shared/validation/record'
import { publishChatSecretFile } from './chat-secret-vault-file'

// Past a key's life plus clock skew there is nothing left to hold back.
const KEEP_MS = CHAT_SECRET_TTL_MS + 10 * 60_000

type Row = { chatId: string; messageId: string; at: number }

const keyOf = (chatId: string, messageId: string): string => `${chatId}\0${messageId}`

export class ChatSecretCancellations {
  private readonly rows = new Map<string, Row>()
  private loaded: Promise<void> | null = null
  private writes: Promise<unknown> = Promise.resolve()
  private unsaved = false

  constructor(
    private readonly path: string,
    private readonly now: () => number = Date.now
  ) {}

  /** Held in memory at once; rejects when it could not be saved. */
  add(chatId: string, messageId: string): Promise<void> {
    this.rows.set(keyOf(chatId, messageId), { chatId, messageId, at: this.now() })
    this.unsaved = true
    return this.save()
  }

  has(chatId: string, messageId: string | undefined): boolean {
    return messageId !== undefined && this.rows.has(keyOf(chatId, messageId))
  }

  ready(): Promise<void> {
    return (this.loaded ??= this.read().catch((error: unknown) => {
      this.loaded = null
      throw error
    }))
  }

  /** Writes what is not on disk yet and drops what has outlived every key. */
  save(): Promise<void> {
    const next = this.writes.then(async () => {
      await this.ready()
      for (const [key, row] of this.rows) {
        if (this.now() - row.at > KEEP_MS) {
          this.rows.delete(key)
          this.unsaved = true
        }
      }
      if (!this.unsaved) {
        return
      }
      this.unsaved = false
      const saved = await publishChatSecretFile(this.path, [...this.rows.values()]).catch(
        (error: unknown) => {
          this.unsaved = true
          throw error
        }
      )
      if (!saved) {
        this.unsaved = true
        throw new Error('The cancellation file could not be restricted to this user.')
      }
    })
    this.writes = next.catch(() => undefined)
    return next
  }

  private async read(): Promise<void> {
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(this.path, 'utf8'))
    } catch (error) {
      if (error instanceof SyntaxError || (isRecord(error) && error.code === 'ENOENT')) {
        return
      }
      throw error
    }
    for (const row of Array.isArray(parsed) ? parsed : []) {
      if (
        isRecord(row) &&
        typeof row.chatId === 'string' &&
        typeof row.messageId === 'string' &&
        typeof row.at === 'number'
      ) {
        const { chatId, messageId, at } = row
        this.rows.set(keyOf(chatId, messageId), { chatId, messageId, at })
      }
    }
  }
}
