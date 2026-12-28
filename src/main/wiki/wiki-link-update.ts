import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { errnoCodeOrUnknown } from '../../shared/errors/errno-code'
import type { WikiLinkFailureReason, WikiLinkUpdate } from '../../shared/wiki/wiki-file-change'
import { WikiFileError } from '../../shared/wiki/wiki-file-error'
import { WIKI_DOCUMENT_MAX_BYTES } from '../../shared/wiki/wiki-home'
import { rewriteWikiReferences } from '../../shared/wiki/wiki-link-references'
import { writeWikiDocument } from './wiki-document-files'
import { decodeUtf8Exactly } from './wiki-document-identity'
import type { WikiDraftStore } from './wiki-draft-store'
import { ownDocument } from './wiki-file-change-paths'

export type WikiLinkPlan = {
  rootKey: string
  from: string
  to: string | null
  /** Hashes of the documents as shown in the confirmation. */
  linking: { path: string; hash: string }[]
  /** Set once applied, so only the links that failed can be tried again. */
  retry?: string[]
}

export const wikiContentHash = (content: string): string =>
  createHash('sha256').update(content).digest('hex')

export async function updateWikiLinks(
  drafts: WikiDraftStore,
  root: string,
  plan: WikiLinkPlan,
  paths: string[]
): Promise<WikiLinkUpdate> {
  const { to } = plan
  if (to === null) {
    return { fixed: 0, failed: [] }
  }
  const planned = new Map(plan.linking.map((entry) => [entry.path, entry.hash]))
  const retrying = (plan.retry?.length ?? 0) > 0
  const update: WikiLinkUpdate = { fixed: 0, failed: [] }
  for (const path of paths) {
    const moved = path === to
    const result = await updateOne(drafts, root, plan, path, {
      to,
      oldPath: moved ? plan.from : path,
      expectedHash: retrying || moved ? undefined : planned.get(path)
    })
    if (typeof result === 'number') {
      update.fixed += result
    } else {
      update.failed.push({ path, reason: result })
    }
  }
  plan.retry = update.failed.map((entry) => entry.path)
  return update
}

async function updateOne(
  drafts: WikiDraftStore,
  root: string,
  plan: WikiLinkPlan,
  path: string,
  { to, oldPath, expectedHash }: { to: string; oldPath: string; expectedHash: string | undefined }
): Promise<number | WikiLinkFailureReason> {
  if (!/\.md$/i.test(path)) {
    return 0
  }
  try {
    const diskPath = await ownDocument(root, path)
    if (!diskPath) {
      return 'changed'
    }
    const content = decodeUtf8Exactly(await readFile(diskPath))
    if (content === null) {
      return 'not-utf8'
    }
    if (expectedHash !== undefined && wikiContentHash(content) !== expectedHash) {
      return 'changed'
    }
    const next = rewriteWikiReferences(content, oldPath, path, plan.from, to)
    if (!next.ok) {
      return 'verify'
    }
    if (next.changed === 0) {
      return 0
    }
    if (await drafts.find({ rootKey: plan.rootKey, path })) {
      return 'draft'
    }
    if (Buffer.byteLength(next.content, 'utf-8') > WIKI_DOCUMENT_MAX_BYTES) {
      return 'too-large'
    }
    await writeWikiDocument(root, path, next.content, content)
    return next.changed
  } catch (error) {
    if (error instanceof WikiFileError && error.code === 'changed-externally') {
      return 'changed'
    }
    console.error('[wiki] link update failed', errnoCodeOrUnknown(error))
    return 'failed'
  }
}
