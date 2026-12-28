import { create } from 'zustand'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store/index'
import {
  changesNeedPreview,
  type WikiDraft,
  type WikiEditDocument,
  type WikiWriteResult
} from '../../../../../shared/wiki/wiki-editing'
import { flushPendingEditorBuffer } from '@/store/slices/editor/buffers/editor-pending-flush'

export type WikiEditMode = 'source' | 'rich'

export type WikiEditSession = {
  rootKey: string
  path: string
  format: 'markdown' | 'text'
  /** What the file held when last read or written. */
  base: string
  content: string
  version: string
  mode: WikiEditMode
  /** Bumped when content is replaced from outside, so editors remount. */
  revision: number
  /** The rich editor changed the content since it was last saved or reviewed. */
  richEdited: boolean
  /** The file differs from `base`; null `disk` means it is gone. */
  conflict: { disk: string | null } | null
  recovered: boolean
}

type Resolve = (done: boolean) => void

type WikiEditState = {
  session: WikiEditSession | null
  saving: boolean
  conflictOpen: boolean
  /** The change review is open; `resolve` is null when it was opened only to look. */
  preview: { resolve: Resolve | null } | null
  /** A leave is waiting for the user's choice. */
  leave: { resolve: Resolve } | null
}

export const useWikiEditSession = create<WikiEditState>(() => ({
  session: null,
  saving: false,
  conflictOpen: false,
  preview: null,
  leave: null
}))

/** The document being edited, read once without subscribing. */
export function currentWikiEditPath(): string | null {
  return useWikiEditSession.getState().session?.path ?? null
}

const { getState, setState } = useWikiEditSession

export const wikiEditorFileId = (session: WikiEditSession): string =>
  `wiki:${session.rootKey}:${session.path}`

export const isWikiSessionDirty = (session: WikiEditSession | null): boolean =>
  session !== null && session.content !== session.base

function patch(change: Partial<WikiEditSession>): void {
  const { session } = getState()
  if (session) {
    setState({ session: { ...session, ...change } })
  }
}

/** The rich editor commits on a delay; take what is typed before reading the content. */
export function flushWikiEditor(): WikiEditSession | null {
  const { session } = getState()
  if (session?.mode === 'rich') {
    flushPendingEditorBuffer(useAppStore.getState(), wikiEditorFileId(session))
  }
  return getState().session
}

export function startWikiEdit(
  document: Extract<WikiEditDocument, { content: string }>,
  mode: WikiEditMode,
  draft?: WikiDraft
): void {
  const base = draft?.base ?? document.content
  const conflict = draft && document.content !== draft.base ? { disk: document.content } : null
  setState({
    session: {
      rootKey: document.rootKey,
      path: document.path,
      format: document.format,
      base,
      content: draft?.content ?? base,
      version: document.version,
      mode,
      revision: 0,
      richEdited: false,
      conflict,
      recovered: draft !== undefined
    },
    saving: false,
    conflictOpen: conflict !== null,
    preview: null
  })
}

export function endWikiEdit(): void {
  setState({ session: null, saving: false, conflictOpen: false, preview: null })
}

/** Names one mounted editor, so a late commit cannot land in another document or version. */
export const wikiEditorKey = (session: WikiEditSession): string =>
  `${wikiEditorFileId(session)}:${session.revision}`

export function setWikiContent(editorKey: string, content: string, fromRich = false): void {
  const { session } = getState()
  if (session && wikiEditorKey(session) === editorKey && content !== session.content) {
    patch({ content, richEdited: session.richEdited || fromRich })
  }
}

export function setWikiMode(mode: WikiEditMode): void {
  const session = flushWikiEditor()
  if (session && session.mode !== mode) {
    patch({ mode })
  }
}

function writeFailure(reason: Extract<WikiWriteResult, { ok: false }>['reason']): string {
  if (reason === 'too-large') {
    return translate('wiki.edit.error.tooLarge', 'This document is over 2 MB and was not saved.')
  }
  if (reason === 'disconnected') {
    return translate('wiki.edit.error.disconnected', 'The wiki folder is no longer connected.')
  }
  if (reason === 'exists') {
    return translate('wiki.edit.error.exists', 'A document with this name already exists.')
  }
  if (reason === 'invalid') {
    return translate('wiki.edit.error.invalid', 'This name cannot be used.')
  }
  return translate('wiki.edit.error.failed', 'The document could not be saved.')
}

/** Reads the file again and records whether it moved away from what the edit started from. */
export async function checkWikiDisk(force = false): Promise<void> {
  const before = getState().session
  if (!before || getState().saving) {
    return
  }
  const read = await window.api.wiki.readForEdit(before.path, force ? undefined : before.version)
  const session = getState().session
  // A save or another check finished first; its result is newer than this one.
  if (session?.path !== before.path || session.base !== before.base || getState().saving) {
    return
  }
  if (read.ok && 'unchanged' in read) {
    return
  }
  const dirty = isWikiSessionDirty(flushWikiEditor())
  if (!read.ok) {
    if (read.reason !== 'not-found') {
      return
    }
    if (!dirty) {
      endWikiEdit()
    } else if (session.conflict?.disk !== null) {
      patch({ conflict: { disk: null }, version: '' })
      setState({ conflictOpen: true })
    }
    return
  }
  if (read.content === session.base) {
    patch({ version: read.version, conflict: null })
  } else if (!dirty || read.content === getState().session?.content) {
    patch({
      base: read.content,
      content: read.content,
      version: read.version,
      conflict: null,
      richEdited: false,
      revision: session.revision + 1
    })
  } else if (session.conflict?.disk !== read.content) {
    patch({ version: read.version, conflict: { disk: read.content } })
    setState({ conflictOpen: true })
  }
}

async function write(expected: string | null): Promise<boolean> {
  const session = flushWikiEditor()
  if (!session || getState().saving) {
    return false
  }
  const { rootKey, path, content } = session
  setState({ saving: true })
  let result: WikiWriteResult
  try {
    result = await window.api.wiki.writeDocument({ rootKey, path, content, expected })
  } catch (error) {
    console.error('[wiki] save failed', error)
    result = { ok: false, reason: 'failed' }
  }
  setState({ saving: false })
  if (result.ok) {
    patch({ base: content, version: '', conflict: null, richEdited: false, recovered: false })
    setState({ conflictOpen: false })
    return true
  }
  if (result.reason === 'changed' || (result.reason === 'exists' && expected === null)) {
    await checkWikiDisk(true)
    setState({ conflictOpen: true })
  } else {
    toast.error(writeFailure(result.reason))
  }
  return false
}

/** Saves against what was last read; a conflict is shown instead of being written over. */
export function saveWikiEdit(): Promise<boolean> {
  const { session } = getState()
  if (session?.conflict) {
    setState({ conflictOpen: true })
    return Promise.resolve(false)
  }
  return session ? write(session.base) : Promise.resolve(false)
}

/** The Save command: a rich edit that reaches several places is shown before it is written. */
export function requestWikiSave(): Promise<boolean> {
  const session = flushWikiEditor()
  if (!session) {
    return Promise.resolve(false)
  }
  if (!isWikiSessionDirty(session) && !session.conflict) {
    return Promise.resolve(true)
  }
  if (
    !session.conflict &&
    session.richEdited &&
    changesNeedPreview(session.base, session.content)
  ) {
    return new Promise((resolve) => setState({ preview: { resolve } }))
  }
  return saveWikiEdit()
}

export function showWikiChanges(): void {
  flushWikiEditor()
  setState({ preview: { resolve: null } })
}

export async function answerWikiPreview(choice: 'save' | 'source' | 'cancel'): Promise<void> {
  const resolve = getState().preview?.resolve
  setState({ preview: null })
  if (choice === 'source') {
    // The change has been seen; saving from source should not ask again.
    patch({ mode: 'source', richEdited: false })
  }
  resolve?.(choice === 'save' ? await saveWikiEdit() : false)
}

export function takeWikiDiskVersion(): void {
  const { session } = getState()
  if (session?.conflict?.disk != null) {
    patch({
      base: session.conflict.disk,
      content: session.conflict.disk,
      conflict: null,
      richEdited: false,
      revision: session.revision + 1
    })
    setState({ conflictOpen: false })
  }
}

/** Writes the edit over the disk version the user was just shown. */
export function overwriteWikiDiskVersion(): Promise<boolean> {
  const { session } = getState()
  return session?.conflict ? write(session.conflict.disk) : Promise.resolve(false)
}

/** Resolves true when the edit is finished, saved or thrown away. */
export function requestWikiLeave(): Promise<boolean> {
  const session = flushWikiEditor()
  if (!isWikiSessionDirty(session)) {
    endWikiEdit()
    return Promise.resolve(true)
  }
  const pending = getState().leave
  return new Promise((resolve) => {
    setState({
      leave: {
        resolve: pending
          ? (done) => {
              pending.resolve(done)
              resolve(done)
            }
          : resolve
      }
    })
  })
}

export async function answerWikiLeave(choice: 'save' | 'discard' | 'cancel'): Promise<void> {
  const resolve = getState().leave?.resolve
  setState({ leave: null })
  let done = false
  if (choice === 'discard') {
    done = true
  } else if (choice === 'save') {
    done = await requestWikiSave()
  }
  const { session } = getState()
  if (done && session) {
    // Ending first stops a pending draft write from bringing the draft back.
    endWikiEdit()
    await window.api.wiki.clearDraft({ rootKey: session.rootKey, path: session.path })
  }
  resolve?.(done)
}
