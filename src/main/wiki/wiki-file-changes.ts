import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import type {
  WikiBacklinks,
  WikiFileChangeApply,
  WikiFileChangePlan,
  WikiFileChangeRequest,
  WikiFileChangeResult
} from '../../shared/wiki/wiki-file-change'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import { rewriteWikiReferences } from '../../shared/wiki/wiki-link-references'
import { isWikiPathSendable } from '../../shared/wiki/wiki-path-rules'
import { scanWikiBacklinks } from './wiki-backlinks'
import { connectedWikiRoot, resolveDocument } from './wiki-document-editing'
import { writeWikiDocument } from './wiki-document-files'
import { decodeUtf8Exactly, wikiRootKey } from './wiki-document-identity'
import type { WikiDraftStore } from './wiki-draft-store'
import { destination, moveFile, ownDocument, targetPath } from './wiki-file-change-paths'
import { updateWikiLinks, wikiContentHash, type WikiLinkPlan } from './wiki-link-update'
import type { WikiSettingsStore } from './wiki-settings-store'

const MAX_PLANS = 8

export class WikiFileChanges {
  private readonly plans = new Map<string, WikiLinkPlan>()
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly store: WikiSettingsStore,
    private readonly drafts: WikiDraftStore,
    private readonly trash: (diskPath: string) => Promise<void>
  ) {}

  async backlinks(path: string): Promise<WikiBacklinks> {
    const root = await connectedWikiRoot(this.store)
    if (!root || !(await ownDocument(root, path).catch(() => null))) {
      return { ok: false }
    }
    const { documents, partial } = await scanWikiBacklinks(root, path)
    return { ok: true, documents: documents.map(({ path, count }) => ({ path, count })), partial }
  }

  async plan(request: WikiFileChangeRequest): Promise<WikiFileChangePlan> {
    const root = await connectedWikiRoot(this.store)
    const settings = await this.store.read()
    if (!root || !settings) {
      return { ok: false, reason: 'disconnected' }
    }
    try {
      const from = request.path
      const source = await ownDocument(root, from)
      if (!source) {
        return { ok: false, reason: 'not-found' }
      }
      let to: string | null = null
      if (request.action !== 'delete') {
        to = await targetPath(root, request)
        if (!to || to === from) {
          return { ok: false, reason: to ? 'exists' : 'invalid' }
        }
        const free = await destination(root, from, to)
        if (typeof free === 'string') {
          return { ok: false, reason: free }
        }
      }
      const rootKey = wikiRootKey(root)
      const draft = await this.drafts.find({ rootKey, path: from })
      const content = decodeUtf8Exactly(await readFile(source))
      if (draft && content !== draft.base && content !== draft.content) {
        return { ok: false, reason: 'conflict' }
      }
      // A draft left by a deleted document of the new name must not be overwritten.
      if (
        to &&
        to.toLowerCase() !== from.toLowerCase() &&
        (await this.drafts.find({ rootKey, path: to }))
      ) {
        return { ok: false, reason: 'exists' }
      }
      const { documents, partial } = await scanWikiBacklinks(root, from)
      let ownLinkCount = 0
      if (to && content !== null && /\.md$/i.test(from)) {
        const own = rewriteWikiReferences(content, from, to, from, to)
        ownLinkCount = own.ok ? own.changed : 0
      }
      const includedForAi = isWikiPathSendable(from, settings)
      const listed = settings.files.includes(from)
      const planId = randomUUID()
      this.plans.set(planId, {
        rootKey,
        from,
        to,
        linking: documents.map((entry) => ({
          path: entry.path,
          hash: wikiContentHash(entry.content)
        }))
      })
      for (const stale of [...this.plans.keys()].slice(0, -MAX_PLANS)) {
        this.plans.delete(stale)
      }
      return {
        ok: true,
        planId,
        from,
        to,
        linkCount: documents.reduce((sum, entry) => sum + entry.count, 0),
        documentCount: documents.length,
        ownLinkCount,
        includedForAi,
        includedForAiAfter:
          to !== null &&
          (listed ||
            isWikiPathSendable(to, {
              folders: settings.folders,
              files: []
            })),
        hasDraft: draft !== undefined && draft.content !== content,
        partial
      }
    } catch (error) {
      console.error('[wiki] file change plan failed', errnoCodeOrUnknown(error))
      return { ok: false, reason: error instanceof WikiFileError ? 'invalid' : 'failed' }
    }
  }

  apply(input: WikiFileChangeApply): Promise<WikiFileChangeResult> {
    return this.oneAtATime(() => this.run(input))
  }

  /** Tries the documents that failed again, with what they hold now. */
  retryLinks(planId: string): Promise<WikiFileChangeResult> {
    return this.oneAtATime(async () => {
      const root = await connectedWikiRoot(this.store)
      const plan = this.plans.get(planId)
      if (!root || !plan?.retry || !plan.to || wikiRootKey(root) !== plan.rootKey) {
        return { ok: false, reason: 'expired' }
      }
      // A new document under the old name means the links are wanted as they are.
      if (
        plan.from.toLowerCase() !== plan.to.toLowerCase() &&
        (await resolveDocument(root, plan.from))?.exists
      ) {
        return { ok: false, reason: 'exists' }
      }
      const update = await updateWikiLinks(this.drafts, root, plan, plan.retry)
      return { ok: true, path: plan.to, ...update }
    })
  }

  private oneAtATime(task: () => Promise<WikiFileChangeResult>): Promise<WikiFileChangeResult> {
    const result = this.queue.then(task).catch((error): WikiFileChangeResult => {
      console.error('[wiki] file change failed', errnoCodeOrUnknown(error))
      return { ok: false, reason: 'failed' }
    })
    this.queue = result
    return result
  }

  private async run({
    planId,
    updateLinks,
    draft: draftChoice
  }: WikiFileChangeApply): Promise<WikiFileChangeResult> {
    const root = await connectedWikiRoot(this.store)
    const plan = this.plans.get(planId)
    if (!plan || plan.retry) {
      return { ok: false, reason: 'expired' }
    }
    if (!root || wikiRootKey(root) !== plan.rootKey) {
      return { ok: false, reason: 'disconnected' }
    }
    const { from, to, rootKey } = plan
    const source = await ownDocument(root, from)
    if (!source) {
      return { ok: false, reason: 'not-found' }
    }
    if (to === null) {
      return this.remove(root, plan, source, draftChoice)
    }
    const free = await destination(root, from, to)
    if (typeof free === 'string') {
      return { ok: false, reason: free === 'exists' ? 'exists' : 'failed' }
    }
    const moved = await this.withFileSelection(root, from, to, () =>
      moveFile(source, free.diskPath, free.sameFile)
    )
    if (!moved) {
      return { ok: false, reason: 'exists' }
    }
    await this.drafts.move(rootKey, from, to)
    if (!updateLinks) {
      return { ok: true, path: to, fixed: 0, failed: [] }
    }
    plan.retry = []
    const update = await updateWikiLinks(this.drafts, root, plan, [
      to,
      ...plan.linking.map((e) => e.path)
    ])
    return { ok: true, path: to, ...update }
  }

  private async remove(
    root: string,
    plan: WikiLinkPlan,
    source: string,
    choice: WikiFileChangeApply['draft']
  ): Promise<WikiFileChangeResult> {
    const { from, rootKey } = plan
    const draft = await this.drafts.find({ rootKey, path: from })
    if (draft && draft.content !== (await readFile(source, 'utf-8'))) {
      if (!choice) {
        return { ok: false, reason: 'draft' }
      }
      if (choice === 'save') {
        try {
          await writeWikiDocument(root, from, draft.content, draft.base)
        } catch (error) {
          if (error instanceof WikiFileError && error.code === 'changed-externally') {
            return { ok: false, reason: 'changed' }
          }
          throw error
        }
      }
    }
    try {
      // Never falls back to deleting for good.
      await this.withFileSelection(root, from, null, async () => {
        await this.trash(source)
        return true
      })
    } catch (error) {
      console.error('[wiki] move to trash failed', errnoCodeOrUnknown(error))
      return { ok: false, reason: 'trash-failed' }
    }
    await this.drafts.clear({ rootKey, path: from })
    this.plans.clear()
    return { ok: true, path: null, fixed: 0, failed: [] }
  }

  /**
   * A file chosen for external AI is chosen by path, so the choice follows the file and never
   * stays behind for a later document of the old name. The old choices are cleared first: a
   * failure part way leaves less included, not more.
   */
  private async withFileSelection(
    root: string,
    from: string,
    to: string | null,
    change: () => Promise<boolean>
  ): Promise<boolean> {
    const files = (await this.store.read())?.files ?? []
    const set = (path: string, included: boolean): Promise<void> =>
      this.store.setIncluded({ rootPath: root, kind: 'file', path, included })
    const listed = files.includes(from)
    for (const path of [from, to]) {
      if (path && files.includes(path)) {
        await set(path, false)
      }
    }
    let done = false
    try {
      done = await change()
    } finally {
      const kept = done ? to : from
      if (listed && kept) {
        await set(kept, true)
      }
    }
    return done
  }
}
