import type { WikiFolderStatus } from './wiki-settings'

/** A larger document is not loaded: rendering it would freeze the window. */
export const WIKI_DOCUMENT_MAX_BYTES = 2 * 1024 * 1024

export type WikiHomeDocument = {
  /** Wiki-relative, `/`-separated and NFC. */
  path: string
  modifiedAt: number
}

export type WikiHomeView = {
  status: WikiFolderStatus
  /** Identifies the connected folder to writes; null when none is ready. */
  rootKey: string | null
  /** For display only; the home folder is shown as `~`. */
  rootLabel: string | null
  folders: string[]
  documents: WikiHomeDocument[]
  truncated: boolean
}

export const WIKI_INFO_FIELDS = ['source', 'date', 'tags', 'type', 'author'] as const

export type WikiInfoField = (typeof WIKI_INFO_FIELDS)[number]

export type WikiDocumentView =
  | {
      ok: true
      path: string
      format: 'markdown' | 'text'
      body: string
      /** True when there is front matter that is not a readable YAML mapping. */
      frontMatterUnreadable: boolean
      frontMatter: string
      fields: Partial<Record<WikiInfoField, string>>
      includedForAi: boolean
      modifiedAt: number
      /** Saving it as text would change its bytes, so it cannot be edited here. */
      notUtf8: boolean
    }
  | { ok: false; path: string; reason: 'not-found' | 'too-large' | 'unreadable' | 'disconnected' }
