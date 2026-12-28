import { readFile, stat } from 'node:fs/promises'
import { setImmediate as yieldToEventLoop } from 'node:timers/promises'
import { WIKI_DOCUMENT_MAX_BYTES } from '../../shared/wiki/wiki-home'
import {
  extractWikiReferences,
  wikiReferenceCandidates
} from '../../shared/wiki/wiki-link-references'
import { listWikiDocuments } from './wiki-document-files'
import { decodeUtf8Exactly } from './wiki-document-identity'
import { isShownInWikiHome } from './wiki-home-view'

const MAX_ENTRIES = 20_000
const BATCH = 32

export type WikiLinkingDocument = { path: string; count: number; content: string }

type Candidates = ReturnType<typeof wikiReferenceCandidates> & {
  version: string
  /** Filled by the first full parse, so an unchanged document is parsed once. */
  linked?: string[]
}

// Memory only: a changed modification time or size reads the file again.
const cache = new Map<string, Candidates>()

/** The documents that lead to `target`, found by reading the folder; there is no index. */
export async function scanWikiBacklinks(
  root: string,
  target: string
): Promise<{ documents: WikiLinkingDocument[]; partial: boolean }> {
  const files: { path: string; diskPath: string }[] = []
  let partial = false
  await listWikiDocuments(root, {
    maxEntries: MAX_ENTRIES,
    onDocument: (path, diskPath) => {
      if (path !== target && /\.md$/i.test(path) && isShownInWikiHome(path)) {
        files.push({ path, diskPath })
      }
    },
    onUnreadableFolder: () => {
      partial = true
    },
    onTruncated: () => {
      partial = true
    }
  })

  const documents: WikiLinkingDocument[] = []
  const check = async ({ path, diskPath }: (typeof files)[number]): Promise<void> => {
    try {
      const info = await stat(diskPath)
      if (info.size > WIKI_DOCUMENT_MAX_BYTES) {
        partial = true
        return
      }
      const version = `${info.mtimeMs}:${info.size}`
      let known = cache.get(diskPath)
      let content: string | null = null
      const read = async (): Promise<string> => {
        const bytes = await readFile(diskPath)
        return decodeUtf8Exactly(bytes) ?? bytes.toString('utf-8')
      }
      if (known?.version !== version) {
        content = await read()
        known = { ...wikiReferenceCandidates(content, path), version }
        cache.set(diskPath, known)
      }
      if (!known.alwaysParse && !known.targets.has(target)) {
        return
      }
      if (!known.linked) {
        content ??= await read()
        known.linked = extractWikiReferences(content, path).map((ref) => ref.target)
      }
      const count = known.linked.filter((linked) => linked === target).length
      if (count > 0) {
        documents.push({ path, count, content: content ?? (await read()) })
      }
    } catch {
      partial = true
    }
  }
  for (let start = 0; start < files.length; start += BATCH) {
    await Promise.all(files.slice(start, start + BATCH).map(check))
    // Parsing is synchronous; let other main-process work run between batches.
    await yieldToEventLoop()
  }
  documents.sort((a, b) => a.path.localeCompare(b.path))
  return { documents, partial }
}
