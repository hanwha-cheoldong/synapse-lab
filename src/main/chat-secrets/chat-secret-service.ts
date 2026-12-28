/** Who may store and use a chat's keys on this host, and when they go. */
import {
  CHAT_SECRET_APPROVAL_WAIT_MS,
  chatSecretAgentGuidance,
  type ChatSecretApprovalRequest,
  type ChatSecretFailure,
  type ChatSecretResolveResult,
  type ChatSecretStoreResult,
  type ChatSecretSummary
} from '../../shared/chat-secrets/chat-secret'
import { ChatSecretApprovals } from './chat-secret-approvals'
import {
  chatSecretFailure,
  logWarning,
  sealingSupport,
  storageFailure,
  unsupportedFailure
} from './chat-secret-failures'
import { createMemoryChatSecretGrants, type ChatSecretGrants } from './chat-secret-grants'
import {
  isChatSecretExpired,
  type ChatSecretEntry,
  type ChatSecretVault
} from './chat-secret-vault'
import { invalidSecretsCode, secretConflict } from './chat-secret-input'
import { ChatSecretPurgeTimer } from './chat-secret-purge-timer'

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
  grants?: ChatSecretGrants
  platform?: NodeJS.Platform
  now?: () => number
  approvalWaitMs?: number
  warn?: (message: string, error: unknown) => void
}

const PURGE_RETRY_MS = 60_000

export class ChatSecretService {
  private readonly approvals = new ChatSecretApprovals()
  private readonly grants: ChatSecretGrants
  private readonly now: () => number
  private readonly timer = new ChatSecretPurgeTimer(() => void this.sweep())
  /** Values a cancelled message left behind: unusable now, removed as soon as the file takes it. */
  private readonly doomed = new Set<string>()

  constructor(private readonly deps: ChatSecretServiceDeps) {
    this.grants = deps.grants ?? createMemoryChatSecretGrants()
    this.now = deps.now ?? Date.now
  }

  /** Whether this chat may store keys, and how well this host can keep them. */
  support(sessionId: string): { ok: true; weakerProtection: boolean } | ChatSecretFailure {
    const chat = this.deps.chatOf(sessionId)
    if (!chat) {
      return chatSecretFailure('access_denied')
    }
    return this.unsupported(chat) ?? sealingSupport(this.deps.vault)
  }

  /** All or nothing: the caller sends its message only after `ok`. */
  async store(input: {
    sessionId: string
    messageId?: string
    secrets: readonly { name: string; value: string }[]
    replace?: boolean
  }): Promise<ChatSecretStoreResult> {
    const chat = this.deps.chatOf(input.sessionId)
    const support = this.support(input.sessionId)
    if (!chat || !support.ok) {
      return support.ok ? chatSecretFailure('access_denied') : support
    }
    const names = input.secrets.map((secret) => secret.name)
    const invalid = invalidSecretsCode(input.secrets)
    if (invalid) {
      return chatSecretFailure(invalid)
    }
    try {
      const held = (await this.held(chat.chatId)).filter(
        (entry) => !isChatSecretExpired(entry, this.now())
      )
      const conflict = secretConflict(held, names, input)
      if (conflict) {
        return {
          ...chatSecretFailure(conflict.code),
          ...(conflict.names && { names: conflict.names })
        }
      }
      const added = await this.deps.vault.put(chat.chatId, input.secrets, input.messageId)
      await this.forgetGone()
      await this.armExpiry()
      return {
        ok: true,
        stored: added.map((entry) => this.summary(entry)),
        weakerProtection: support.weakerProtection,
        guidance: chatSecretAgentGuidance(names)
      }
    } catch (error) {
      return storageFailure(error)
    }
  }

  async list(sessionId: string): Promise<ChatSecretSummary[]> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat) {
      return []
    }
    return (await this.held(chat.chatId))
      .filter((entry) => !isChatSecretExpired(entry, this.now()))
      .map((entry) => this.summary(entry))
  }

  async delete(sessionId: string, name: string): Promise<boolean> {
    const chat = this.deps.chatOf(sessionId)
    return chat
      ? this.remove((entry) => entry.chatId === chat.chatId && entry.name === name)
      : false
  }

  /** A queued message the user cancelled takes its keys with it. */
  async cancelMessage(sessionId: string, messageId: string): Promise<void> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat) {
      return
    }
    try {
      for (const entry of await this.deps.vault.entries(chat.chatId)) {
        if (entry.messageId === messageId) {
          this.doomed.add(entry.id)
        }
      }
      await this.remove((entry) => this.doomed.has(entry.id))
    } catch (error) {
      this.warn('could not remove a cancelled message’s keys, retrying', error)
      this.timer.set(PURGE_RETRY_MS)
    }
  }

  async resolve(input: {
    token: string
    names: readonly string[]
    command: string
    signal?: AbortSignal
  }): Promise<ChatSecretResolveResult> {
    try {
      const sessionId = await this.deps.vault.tokenSession(input.token)
      const chat = sessionId ? this.deps.chatOf(sessionId) : null
      if (!chat) {
        return chatSecretFailure('access_denied')
      }
      const unsupported = this.unsupported(chat)
      if (unsupported) {
        return unsupported
      }
      let found = await this.find(chat.chatId, input.names)
      if (!Array.isArray(found)) {
        return found
      }
      const unallowed = found.filter((entry) => !this.grants.has(entry.id))
      if (unallowed.length > 0) {
        const decision = await this.approvals.wait({
          chatId: chat.chatId,
          entries: unallowed,
          command: input.command,
          now: this.now(),
          waitMs: this.deps.approvalWaitMs ?? CHAT_SECRET_APPROVAL_WAIT_MS,
          ...(input.signal ? { signal: input.signal } : {})
        })
        if (decision === 'denied' || decision === 'timeout') {
          return chatSecretFailure(`approval_${decision}`)
        }
        // Time passed: the chat may be gone, or a value expired or replaced.
        if (!this.deps.chatOf(sessionId!)) {
          return chatSecretFailure('access_denied')
        }
        found = await this.find(chat.chatId, input.names)
        if (!Array.isArray(found)) {
          return found
        }
        if (!found.every((entry) => this.grants.has(entry.id))) {
          return chatSecretFailure('approval_timeout')
        }
      }
      const env: Record<string, string> = {}
      for (const entry of found) {
        env[entry.name] = await this.deps.vault.open(entry)
      }
      return { ok: true, env }
    } catch (error) {
      return storageFailure(error)
    }
  }

  approvalRequests(sessionId: string): ChatSecretApprovalRequest[] {
    const chat = this.deps.chatOf(sessionId)
    return chat ? this.approvals.list(chat.chatId) : []
  }

  onApprovalsChange(listener: () => void): () => void {
    return this.approvals.onChange(listener)
  }

  decide(sessionId: string, requestId: string, allow: boolean): boolean {
    const chat = this.deps.chatOf(sessionId)
    const entryIds = chat ? this.approvals.decide(chat.chatId, requestId, allow) : null
    if (entryIds && allow) {
      // Before the waiting command resumes: its continuation is a later microtask.
      for (const entryId of entryIds) {
        this.grants.add(entryId)
      }
    }
    return entryIds !== null
  }

  /** The token a chat's agent and its subagents present; null where keys can't be used. */
  async tokenFor(sessionId: string): Promise<string | null> {
    const chat = this.deps.chatOf(sessionId)
    if (!chat || this.unsupported(chat)) {
      return null
    }
    try {
      return await this.deps.vault.issueToken(sessionId)
    } catch (error) {
      this.warn('could not issue a chat key token', error)
      return null
    }
  }

  /** Before a chat's delete commits. Throws when the block could not be saved. */
  async blockChat(chatId: string): Promise<void> {
    if ((await this.deps.vault.allEntries()).some((entry) => entry.chatId === chatId)) {
      await this.deps.vault.revoke([chatId])
      await this.forgetGone()
    }
  }

  /** The delete was refused: the chat keeps its keys. */
  async unblockChat(chatId: string): Promise<void> {
    try {
      await this.deps.vault.restore([chatId])
    } catch (error) {
      this.warn('could not restore the keys of a chat that was not deleted', error)
    }
  }

  /** Removes what has expired, was blocked, or belongs to a deleted chat; retries a failure. */
  async sweep(): Promise<void> {
    try {
      if (this.doomed.size > 0) {
        await this.deps.vault.remove((entry) => this.doomed.has(entry.id))
        this.doomed.clear()
      }
      const live = this.deps.liveChats()
      await this.deps.vault.purge({
        chat: (chatId) => live?.chatIds.has(chatId) ?? true,
        session: (sessionId) => live?.sessionIds.has(sessionId) ?? true
      })
      await this.forgetGone()
      await this.armExpiry()
    } catch (error) {
      this.warn('could not remove stored keys, retrying', error)
      this.timer.set(PURGE_RETRY_MS)
    }
  }

  readonly stop = (): void => this.timer.stop()

  private async held(chatId: string): Promise<ChatSecretEntry[]> {
    return (await this.deps.vault.entries(chatId)).filter((entry) => !this.doomed.has(entry.id))
  }

  private async find(
    chatId: string,
    names: readonly string[]
  ): Promise<ChatSecretEntry[] | ChatSecretFailure> {
    const held = await this.held(chatId)
    const found: ChatSecretEntry[] = []
    for (const name of names) {
      const entry = held.find((candidate) => candidate.name === name)
      if (!entry) {
        return chatSecretFailure('secret_not_found')
      }
      if (isChatSecretExpired(entry, this.now())) {
        void this.sweep()
        return chatSecretFailure('secret_expired')
      }
      found.push(entry)
    }
    return found
  }

  private async remove(matches: (entry: ChatSecretEntry) => boolean): Promise<boolean> {
    const removed = await this.deps.vault.remove(matches)
    await this.forgetGone()
    return removed > 0
  }

  private async forgetGone(): Promise<void> {
    const ids = new Set<string>()
    for (const entry of await this.deps.vault.allEntries()) {
      if ((await this.held(entry.chatId)).some((held) => held.id === entry.id)) {
        ids.add(entry.id)
      }
    }
    this.grants.retain(ids)
    this.approvals.retain(ids)
  }

  private summary(entry: ChatSecretEntry): ChatSecretSummary {
    return { name: entry.name, expiresAt: entry.expiresAt, allowed: this.grants.has(entry.id) }
  }

  private async armExpiry(): Promise<void> {
    const entries = await this.deps.vault.allEntries()
    this.timer.set(
      entries.length === 0
        ? null
        : Math.max(0, Math.min(...entries.map((entry) => entry.expiresAt)) - this.now())
    )
  }

  private unsupported(chat: ChatSecretChat): ChatSecretFailure | null {
    return unsupportedFailure(chat, this.deps.platform ?? process.platform)
  }

  private warn(message: string, error: unknown): void {
    ;(this.deps.warn ?? logWarning)(message, error)
  }
}
