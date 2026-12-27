import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import {
  canShowWorkspaceFileBrowserAction,
  filePreviewKeys
} from '@/lib/browser/documents/file-preview'
import { useAppStoreFieldsWhen } from '@/store/use-app-store-keys'
import { changedFileOpenLabel } from '@/lib/files/open/changed-file-view'
import { isHtmlFilePath } from '@/components/terminal-pane/links/files/local-html-file-destinations'
import { createNativeChatFileHref } from '../../../../../shared/native-chat/file-access/native-chat-href-routing'
import { useNativeChatFileOpen } from '../links/actions/native-chat-link-click-context'
import type { NativeChatFileCardAction } from './NativeChatFileCard'

/** Opens a changed file's current version; `action` is null where this chat cannot open files, or the file is gone. */
export function useNativeChatChangedFileOpen(
  path: string,
  exists = true
): { action: NativeChatFileCardAction | null; gone: boolean } {
  const t = useTranslate()
  const opener = useNativeChatFileOpen()
  const href = createNativeChatFileHref(path, 'literal')
  const [missing, setMissing] = useState(false)
  const present = exists && !missing
  useEffect(() => {
    if (!opener || !present) {
      return
    }
    let cancelled = false
    void opener.exists(href).then((found) => {
      if (!cancelled && found === false) {
        setMissing(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [href, opener, present])
  const absolutePath = useMemo(() => opener?.resolvePath(href) ?? null, [href, opener])
  const worktreeId = opener?.worktreeId
  const page = present && !!worktreeId && absolutePath !== null && isHtmlFilePath(absolutePath)
  // The label follows the same capability the click re-checks.
  const canShowPage = useAppStoreFieldsWhen(
    page,
    filePreviewKeys,
    (state) => page && canShowWorkspaceFileBrowserAction(state, worktreeId, absolutePath),
    false
  )
  if (!opener || !present) {
    return { action: null, gone: missing }
  }
  const label = changedFileOpenLabel(canShowPage ? 'orca-browser' : 'editor', t)
  const action = {
    label,
    // A card can come from an old turn; the file on disk may have changed or gone since.
    tooltip: t('components.native-chat.tool.openCurrentFile', '{{action}} (current version)', {
      action: label
    }),
    // The click-time capability wins over the rendered label if it changed in between.
    onOpen: () =>
      opener.open(href, {
        destination: opener.destinationFor(href),
        onMissing: () => setMissing(true)
      })
  }
  return { action, gone: false }
}
