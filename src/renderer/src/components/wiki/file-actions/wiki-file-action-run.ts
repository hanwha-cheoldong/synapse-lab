import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import type { WikiFileChangeApply } from '../../../../../shared/wiki/wiki-file-change'
import { endWikiEdit, useWikiEditSession } from '../editing/wiki-edit-session'
import { useWikiFileAction } from './wiki-file-action-store'
import { wikiFileChangeFailure } from './wiki-file-action-text'

/** Ends an edit of `path` and drops its draft; a pending draft write is cancelled first. */
export async function closeWikiEditOf(path: string): Promise<void> {
  const session = useWikiEditSession.getState().session
  if (session?.path === path) {
    endWikiEdit()
    await window.api.wiki.clearDraft({ rootKey: session.rootKey, path })
  }
}

/** Resolves to the document to show next; undefined when nothing changed. */
export async function applyWikiFileChange(
  from: string,
  apply: WikiFileChangeApply
): Promise<string | null | undefined> {
  const result = await window.api.wiki.applyFileChange(apply)
  if (!result.ok) {
    toast.error(wikiFileChangeFailure(result.reason))
    return undefined
  }
  await closeWikiEditOf(from)
  if (result.failed.length > 0) {
    useWikiFileAction.setState({
      report: { planId: apply.planId, fixed: result.fixed, failed: result.failed }
    })
  } else {
    toast.success(
      result.path === null
        ? translate('wiki.file.done.trashed', 'Moved to the Trash.')
        : apply.updateLinks
          ? translate('wiki.file.done.moved', 'Done. Links updated: {{count}}', {
              count: result.fixed
            })
          : translate('wiki.file.done.plain', 'Done.')
    )
  }
  return result.path
}

export async function retryWikiLinkUpdate(planId: string): Promise<void> {
  const result = await window.api.wiki.retryLinkUpdate(planId)
  if (!result.ok) {
    toast.error(wikiFileChangeFailure(result.reason))
    return
  }
  useWikiFileAction.setState({
    report: result.failed.length > 0 ? { planId, fixed: result.fixed, failed: result.failed } : null
  })
  if (result.failed.length === 0) {
    toast.success(
      translate('wiki.file.done.moved', 'Done. Links updated: {{count}}', { count: result.fixed })
    )
  }
}
