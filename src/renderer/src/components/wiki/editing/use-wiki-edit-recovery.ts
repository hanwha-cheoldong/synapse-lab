import { useEffect, useRef } from 'react'
import type { WikiHomeView } from '../../../../../shared/wiki/wiki-home'
import { openWikiEdit } from './wiki-edit-open'
import { useWikiEditSession } from './wiki-edit-session'

/** Reopens the newest unsaved edit of the connected folder, once per visit. */
export function useWikiEditRecovery(
  home: WikiHomeView | null,
  select: (path: string) => void
): void {
  const tried = useRef(false)
  useEffect(() => {
    if (tried.current || home?.status !== 'ready') {
      return
    }
    tried.current = true
    void (async () => {
      const [draft] = await window.api.wiki.readDrafts()
      if (draft && !useWikiEditSession.getState().session) {
        select(draft.path)
        await openWikiEdit(draft.path)
      }
    })().catch((error) => console.error('[wiki] draft recovery failed', error))
  }, [home, select])
}
