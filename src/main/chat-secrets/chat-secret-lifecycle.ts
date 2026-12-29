/** When a chat's keys stop working and leave the file: delete, cancel, expiry. */
import { ChatSecretApprovals } from './chat-secret-approvals'
import type { AgentProcess, ChatSecretCallerProof } from './chat-secret-caller-proof'
import type { ChatSecretCancellations } from './chat-secret-cancellations'
import { logWarning, unsupportedFailure } from './chat-secret-failures'
import { createMemoryChatSecretGrants, type ChatSecretGrants } from './chat-secret-grants'
import { ChatSecretPurgeTimer } from './chat-secret-purge-timer'
import type { ChatSecretEntry, ChatSecretVault } from './chat-secret-vault'
import type { ChatSecretFailure } from '../../shared/chat-secrets/chat-secret'

/** `chatId` is the /clear lineage's first session, so a cleared chat keeps its keys. */
export type ChatSecretChat = {
  chatId: string
  agent: string
  executionHostId: string
  wslDistro: string | null
}

export type ChatSecretServiceDeps = {
  vault: ChatSecretVault
  /** Null for a session this host has no record of, a deleted chat's included. */
  chatOf: (sessionId: string) => ChatSecretChat | null
  /** Null when the chat list can't be trusted, so nothing is judged an orphan. */
  liveChats: () => { chatIds: ReadonlySet<string>; sessionIds: ReadonlySet<string> } | null
  /** The running agent processes of a chat, as its host records them. */
  agentProcesses: (chatId: string) => readonly AgentProcess[]
  cancellations: ChatSecretCancellations
  callerProof?: ChatSecretCallerProof
  grants?: ChatSecretGrants
  platform?: NodeJS.Platform
  now?: () => number
  approvalWaitMs?: number
  warn?: (message: string, error: unknown) => void
}

const PURGE_RETRY_MS = 60_000

export class ChatSecretLifecycle {
  protected readonly approvals = new ChatSecretApprovals()
  protected readonly grants: ChatSecretGrants
  protected readonly now: () => number
  private readonly timer = new ChatSecretPurgeTimer(() => void this.sweep())
  /** Chats whose delete is running: their keys are unusable but kept. Memory only, so a restart
   *  mid-delete gives a surviving chat its keys back. */
  protected readonly deleting = new Set<string>()

  constructor(protected readonly deps: ChatSecretServiceDeps) {
    this.grants = deps.grants ?? createMemoryChatSecretGrants()
    this.now = deps.now ?? Date.now
  }

  /** A queued message the user cancelled takes its keys with it. */
  async cancelMessage(sessionId: string, messageId: string): Promise<void> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat || this.unsupported(chat)) {
      return
    }
    const recorded = this.deps.cancellations.add(chat.chatId, messageId)
    try {
      await this.remove((entry) => entry.chatId === chat.chatId && entry.messageId === messageId)
      await recorded
    } catch (error) {
      await recorded.catch(() => {})
      this.warn('could not remove a cancelled message’s keys, retrying', error)
      this.timer.set(PURGE_RETRY_MS)
    }
  }

  /** Before a chat's delete commits: its keys stop working. Never stands in the delete's way. */
  async blockChat(chatId: string): Promise<void> {
    this.deleting.add(chatId)
    await this.forgetGone().catch((error: unknown) =>
      this.warn('could not withdraw what a chat being deleted was allowed', error)
    )
  }

  /** The delete was refused: the chat keeps its keys. */
  unblockChat(chatId: string): void {
    this.deleting.delete(chatId)
  }

  /** After the delete committed. False when stored data may still be on disk; a sweep removes it,
   *  the chat no longer being listed. */
  async chatDeleted(chatId: string): Promise<boolean> {
    this.deleting.delete(chatId)
    try {
      if (await this.deps.vault.removeChat(chatId)) {
        await this.forgetGone()
      }
      return true
    } catch (error) {
      this.warn('could not remove a deleted chat’s keys, retrying', error)
      this.timer.set(PURGE_RETRY_MS)
      return false
    }
  }

  /** Removes what has expired, was cancelled or belongs to a deleted chat; retries a failure. */
  async sweep(): Promise<void> {
    const failed = (error: unknown): void => {
      this.warn('could not remove stored keys, retrying', error)
      this.timer.set(PURGE_RETRY_MS)
    }
    let unsaved: unknown
    try {
      await this.deps.cancellations.save().catch((error: unknown) => {
        unsaved = error
      })
      await this.deps.vault.remove((entry) =>
        this.deps.cancellations.has(entry.chatId, entry.messageId)
      )
      const live = this.deps.liveChats()
      await this.deps.vault.purge({
        chat: (chatId) => live?.chatIds.has(chatId) ?? true,
        session: (sessionId) => live?.sessionIds.has(sessionId) ?? true
      })
      await this.forgetGone()
      await this.armExpiry()
      if (unsaved) {
        failed(unsaved)
      }
    } catch (error) {
      failed(error)
    }
  }

  stop(): void {
    this.timer.stop()
  }

  protected async held(chatId: string): Promise<ChatSecretEntry[]> {
    await this.deps.cancellations.ready()
    if (this.deleting.has(chatId)) {
      return []
    }
    return (await this.deps.vault.entries(chatId)).filter(
      (entry) => !this.deps.cancellations.has(chatId, entry.messageId)
    )
  }

  protected async remove(matches: (entry: ChatSecretEntry) => boolean): Promise<boolean> {
    const removed = await this.deps.vault.remove(matches)
    await this.forgetGone()
    return removed > 0
  }

  protected async forgetGone(): Promise<void> {
    const ids = new Set<string>()
    for (const entry of await this.deps.vault.allEntries()) {
      if ((await this.held(entry.chatId)).some((held) => held.id === entry.id)) {
        ids.add(entry.id)
      }
    }
    this.grants.retain(ids)
    this.approvals.retain(ids)
  }

  protected async armExpiry(): Promise<void> {
    const entries = await this.deps.vault.allEntries()
    this.timer.set(
      entries.length === 0
        ? null
        : Math.max(0, Math.min(...entries.map((entry) => entry.expiresAt)) - this.now())
    )
  }

  protected unsupported(chat: ChatSecretChat): ChatSecretFailure | null {
    return unsupportedFailure(chat, this.deps.platform ?? process.platform)
  }

  protected warn(message: string, error: unknown): void {
    ;(this.deps.warn ?? logWarning)(message, error)
  }
}
