import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import type { WikiDraft } from '../../shared/wiki/wiki-editing'
import { durableWriteTempPath, writeFileDurable } from '../filesystem/durable-file-write'

const MAX_DRAFTS = 20

const DraftSchema = lazyZodSchema(() =>
  z.object({
    rootKey: z.string(),
    path: z.string(),
    base: z.string(),
    content: z.string(),
    updatedAt: z.number()
  })
)

/** Unsaved wiki edits, kept in app data so a restart or crash does not lose them. */
export class WikiDraftStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly file: string) {}

  async list(rootKey: string): Promise<WikiDraft[]> {
    await this.queue
    return (await this.load()).filter((draft) => draft.rootKey === rootKey)
  }

  save(draft: WikiDraft): Promise<void> {
    return this.update((drafts) => [draft, ...drafts.filter((other) => !same(other, draft))])
  }

  clear(key: Pick<WikiDraft, 'rootKey' | 'path'>): Promise<void> {
    return this.update((drafts) => drafts.filter((draft) => !same(draft, key)))
  }

  async find(key: Pick<WikiDraft, 'rootKey' | 'path'>): Promise<WikiDraft | undefined> {
    return (await this.list(key.rootKey)).find((draft) => same(draft, key))
  }

  /** Keeps the unsaved text with a document that was renamed or moved. */
  move(rootKey: string, from: string, to: string): Promise<void> {
    return this.update((drafts) =>
      drafts.map((draft) => (same(draft, { rootKey, path: from }) ? { ...draft, path: to } : draft))
    )
  }

  private update(change: (drafts: WikiDraft[]) => WikiDraft[]): Promise<void> {
    const result = this.queue.then(async () => {
      const next = change(await this.load()).slice(0, MAX_DRAFTS)
      await writeFileDurable(
        durableWriteTempPath(this.file),
        this.file,
        JSON.stringify(next),
        0o600
      )
    })
    this.queue = result.catch(() => {})
    return result
  }

  private async load(): Promise<WikiDraft[]> {
    try {
      return z.array(DraftSchema).parse(JSON.parse(await readFile(this.file, 'utf-8')))
    } catch {
      return []
    }
  }
}

function same(
  left: Pick<WikiDraft, 'rootKey' | 'path'>,
  right: Pick<WikiDraft, 'rootKey' | 'path'>
): boolean {
  return left.rootKey === right.rootKey && left.path === right.path
}
