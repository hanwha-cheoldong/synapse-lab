// Each multi-AI answer group on its host: its question, every AI's answer so far, and the owner's pick.
// One file beside the profile, apart from the bot record, so streaming answers never rewrite a bot.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { join } from 'node:path'
import * as z from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import type { BotLookAroundStore } from './bot-look-around-store'
import {
  MultiAnswerGroupSchema,
  type MultiAnswer,
  type MultiAnswerGroup
} from '../../shared/bots/bot-multi-answer'

export function multiAnswerStoreFile(userDataPath: string): string {
  return join(userDataPath, 'bot-multi-answer.json')
}

const FileSchema = lazyZodSchema(() =>
  z.object({
    groups: z.array(z.unknown()),
    lastAgents: z.record(z.string(), z.array(z.string()))
  })
)

export type MultiAnswerStoreIo = {
  read: () => Promise<string | null>
  write: (text: string) => Promise<void>
}

export function multiAnswerFileIo(path: () => string): MultiAnswerStoreIo {
  return {
    read: async () => readFile(path(), 'utf8').catch(() => null),
    write: async (text) => {
      const target = path()
      const temp = `${target}.${process.pid}.tmp`
      await mkdir(dirname(target), { recursive: true })
      await writeFile(temp, text, { mode: 0o600 })
      await rename(temp, target)
    }
  }
}

/** The host's store, its conversations held to reads and announced like a look's. */
export function createMultiAnswerStore(
  lookAround: BotLookAroundStore,
  userDataPath: () => string
): BotMultiAnswerStore {
  const store = new BotMultiAnswerStore(
    multiAnswerFileIo(() => multiAnswerStoreFile(userDataPath())),
    (sessions) => lookAround.announce(sessions)
  )
  lookAround.adoptReadOnlySessions((sessionId) => store.botOfSession(sessionId))
  return store
}

/** Groups kept per bot; the oldest finished ones go first. */
const MAX_GROUPS_PER_BOT = 50

export class BotMultiAnswerStore {
  private groups: MultiAnswerGroup[] | null = null
  private lastAgents: Record<string, string[]> = {}
  private readOnlyIds: Map<string, string> | null = null
  private writing: Promise<void> = Promise.resolve()
  private saveQueued = false

  constructor(
    private readonly io: MultiAnswerStoreIo,
    private readonly onChange: (sessionIds: ReadonlySet<string>) => void = () => {}
  ) {
    this.ready = this.load()
  }

  /** Reads the saved record once; until it resolves the store looks empty. */
  readonly ready: Promise<void>

  private async load(): Promise<void> {
    const loaded: MultiAnswerGroup[] = []
    {
      const text = await this.io.read()
      if (text) {
        try {
          const parsed = FileSchema.parse(JSON.parse(text))
          this.lastAgents = parsed.lastAgents
          for (const raw of parsed.groups) {
            const group = MultiAnswerGroupSchema.safeParse(raw)
            if (group.success) {
              loaded.push(group.data)
            }
          }
        } catch (error) {
          console.warn('[bots] multi-answer record unreadable; starting it again', error)
        }
      }
    }
    this.groups = [...loaded, ...(this.groups ?? [])]
    this.readOnlyIds = null
    this.onChange(new Set(this.groups.flatMap((group) => [...this.sessionIdsOf(group)])))
  }

  private all(): MultiAnswerGroup[] {
    return (this.groups ??= [])
  }

  list(botId: string): MultiAnswerGroup[] {
    return this.all().filter((group) => group.botId === botId)
  }

  get(groupId: string): MultiAnswerGroup | undefined {
    return this.all().find((group) => group.id === groupId)
  }

  lastAgentsOf(botId: string): string[] {
    return this.lastAgents[botId] ?? []
  }

  rememberAgents(botId: string, agents: readonly string[]): void {
    this.lastAgents = { ...this.lastAgents, [botId]: [...agents] }
    this.save()
  }

  /** Sessions that may only read: every answer of a group that is still open or was not picked. */
  isReadOnlySession(sessionId: string): boolean {
    return this.botOfSession(sessionId) !== null
  }

  /** The bot whose read-only answer this session is; null for any other session. */
  botOfSession(sessionId: string): string | null {
    if (!this.readOnlyIds) {
      const ids = new Map<string, string>()
      for (const group of this.all()) {
        for (const answer of group.answers) {
          if (group.picked?.continuedSessionId !== answer.sessionId) {
            ids.set(answer.sessionId, group.botId)
          }
        }
      }
      this.readOnlyIds = ids
    }
    return this.readOnlyIds.get(sessionId) ?? null
  }

  /** Sessions of the group's answers, for chat lists to leave out. */
  sessionIdsOf(group: MultiAnswerGroup): Set<string> {
    return new Set(group.answers.map((answer) => answer.sessionId))
  }

  add(group: MultiAnswerGroup): void {
    const all = this.all()
    all.push(group)
    const own = all.filter((entry) => entry.botId === group.botId)
    if (own.length > MAX_GROUPS_PER_BOT) {
      const drop = own.find((entry) => entry.picked || entry.cancelled)
      if (drop) {
        all.splice(all.indexOf(drop), 1)
      }
    }
    this.changed(group)
  }

  update(groupId: string, change: (group: MultiAnswerGroup) => MultiAnswerGroup): void {
    const all = this.all()
    const index = all.findIndex((group) => group.id === groupId)
    const before = all[index]
    if (!before) {
      return
    }
    const after = change(before)
    if (after === before) {
      return
    }
    all[index] = after
    this.changed(after)
  }

  updateAnswer(
    groupId: string,
    sessionId: string,
    change: (answer: MultiAnswer) => MultiAnswer
  ): void {
    this.update(groupId, (group) => {
      let changed = false
      const answers = group.answers.map((answer) => {
        if (answer.sessionId !== sessionId) {
          return answer
        }
        const next = change(answer)
        changed ||= next !== answer
        return next
      })
      return changed ? { ...group, answers } : group
    })
  }

  /** Marks answers still `running` that no live run owns (a restart cut them off) as interrupted. */
  settleRunning(botId: string, isLive: (sessionId: string) => boolean): void {
    for (const group of this.list(botId)) {
      for (const answer of group.answers) {
        if (answer.status === 'running' && !isLive(answer.sessionId)) {
          this.updateAnswer(group.id, answer.sessionId, (current) => ({
            ...current,
            status: 'interrupted',
            endedAt: current.endedAt ?? Date.now()
          }))
        }
      }
    }
  }

  private changed(group: MultiAnswerGroup): void {
    this.readOnlyIds = null
    this.save()
    this.onChange(this.sessionIdsOf(group))
  }

  private save(): void {
    if (this.saveQueued) {
      return
    }
    this.saveQueued = true
    this.writing = this.writing.then(async () => {
      this.saveQueued = false
      const text = JSON.stringify({ groups: this.all(), lastAgents: this.lastAgents })
      await this.io.write(text).catch((error: unknown) => {
        console.warn('[bots] could not save multi-answer record', error)
      })
    })
  }
}
