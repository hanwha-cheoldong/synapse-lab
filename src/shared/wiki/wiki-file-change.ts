export type WikiFileChangeRequest =
  | { action: 'rename'; path: string; name: string }
  | { action: 'move'; path: string; folder: string }
  | { action: 'delete'; path: string }

export type WikiFileChangePlan =
  | {
      ok: true
      planId: string
      from: string
      /** null for a delete. */
      to: string | null
      /** Links and front matter paths in other documents that lead here. */
      linkCount: number
      documentCount: number
      /** Relative addresses inside the moved document that the new place would break. */
      ownLinkCount: number
      includedForAi: boolean
      includedForAiAfter: boolean
      hasDraft: boolean
      /** Some documents could not be checked. */
      partial: boolean
    }
  | {
      ok: false
      reason: 'disconnected' | 'not-found' | 'invalid' | 'exists' | 'conflict' | 'failed'
    }

export type WikiLinkFailureReason =
  | 'changed'
  | 'draft'
  | 'not-utf8'
  | 'too-large'
  | 'verify'
  | 'failed'

export type WikiFileChangeApply = {
  planId: string
  updateLinks: boolean
  /** What to do with an unsaved draft of a document being deleted. */
  draft?: 'save' | 'discard'
}

export type WikiLinkUpdate = {
  fixed: number
  failed: { path: string; reason: WikiLinkFailureReason }[]
}

export type WikiFileChangeResult =
  | ({ ok: true; path: string | null } & WikiLinkUpdate)
  | {
      ok: false
      reason:
        | 'disconnected'
        | 'expired'
        | 'not-found'
        | 'exists'
        | 'changed'
        | 'draft'
        | 'trash-failed'
        | 'failed'
    }

export type WikiBacklinks =
  | { ok: true; documents: { path: string; count: number }[]; partial: boolean }
  | { ok: false }
