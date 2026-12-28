import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import {
  checkWikiDisk,
  startWikiEdit,
  useWikiEditSession,
  type WikiEditMode
} from './wiki-edit-session'

/** Starts editing `path`, picking up a draft left by an earlier run. */
export async function openWikiEdit(path: string, mode: WikiEditMode = 'source'): Promise<void> {
  const [read, drafts] = await Promise.all([
    window.api.wiki.readForEdit(path),
    window.api.wiki.readDrafts()
  ])
  if (useWikiEditSession.getState().session) {
    return
  }
  const draft = drafts.find((entry) => entry.path === path)
  if (read.ok && 'content' in read) {
    if (draft && draft.content === read.content) {
      await window.api.wiki.clearDraft(draft)
      startWikiEdit(read, mode)
    } else {
      startWikiEdit(read, draft ? 'source' : mode, draft)
    }
    return
  }
  if (draft && !read.ok && read.reason === 'not-found') {
    // The file went away while the app was closed: keep the draft and say so.
    const format = /\.md$/i.test(path) ? 'markdown' : 'text'
    startWikiEdit(
      { ok: true, rootKey: draft.rootKey, path, format, content: draft.base, version: '' },
      'source',
      draft
    )
    await checkWikiDisk(true)
    return
  }
  toast.error(translate('wiki.edit.error.open', 'This document cannot be opened for editing.'))
}
