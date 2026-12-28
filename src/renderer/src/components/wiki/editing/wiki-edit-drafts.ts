import { registerWindowCloseGuard } from '@/app-shell/shutdown/window-close-request-coordinator'
import { isIntentionalAppRestartInProgress } from '@/app-shell/updates/updater-beforeunload'
import {
  ORCA_APP_RESTART_STARTED_EVENT,
  ORCA_UPDATER_QUIT_AND_INSTALL_STARTED_EVENT
} from '../../../../../shared/updater/updater-renderer-events'
import {
  flushWikiEditor,
  isWikiSessionDirty,
  requestWikiLeave,
  useWikiEditSession,
  type WikiEditSession
} from './wiki-edit-session'

/** Keeps unsaved text in app data, and asks before the window goes away. */

const DRAFT_DELAY_MS = 500
let timer: number | null = null

function cancelTimer(): void {
  if (timer !== null) {
    window.clearTimeout(timer)
    timer = null
  }
}

function writeDraft({ rootKey, path, base, content }: WikiEditSession): void {
  cancelTimer()
  const stored =
    content === base
      ? window.api.wiki.clearDraft({ rootKey, path })
      : window.api.wiki.saveDraft({ rootKey, path, base, content })
  void stored.catch((error) => console.error('[wiki] draft not kept', error))
}

function scheduleDraft(
  { session }: { session: WikiEditSession | null },
  { session: previous }: { session: WikiEditSession | null }
): void {
  if (!session) {
    // A save just made may still have its draft to clear.
    if (timer !== null && previous && !isWikiSessionDirty(previous)) {
      writeDraft(previous)
    }
    cancelTimer()
    return
  }
  const changed = session.content !== previous?.content || session.base !== previous.base
  // Opening a document changes nothing worth keeping or clearing.
  if (changed && (isWikiSessionDirty(session) || previous?.path === session.path)) {
    cancelTimer()
    timer = window.setTimeout(() => writeDraft(session), DRAFT_DELAY_MS)
  }
}

function keepDraftNow(): void {
  const session = flushWikiEditor()
  if (session && isWikiSessionDirty(session)) {
    writeDraft(session)
  }
}

function guardWindowClose(): boolean | Promise<boolean> {
  // A restart does not wait for an answer; the draft brings the text back.
  if (isIntentionalAppRestartInProgress()) {
    keepDraftNow()
    return true
  }
  return requestWikiLeave()
}

const KEEP_DRAFT_EVENTS = [
  ORCA_APP_RESTART_STARTED_EVENT,
  ORCA_UPDATER_QUIT_AND_INSTALL_STARTED_EVENT,
  'pagehide'
]

export function installWikiEditGuards(): () => void {
  const unsubscribe = useWikiEditSession.subscribe(scheduleDraft)
  for (const name of KEEP_DRAFT_EVENTS) {
    window.addEventListener(name, keepDraftNow)
  }
  const unregister = registerWindowCloseGuard(guardWindowClose)
  return () => {
    unsubscribe()
    for (const name of KEEP_DRAFT_EVENTS) {
      window.removeEventListener(name, keepDraftNow)
    }
    unregister()
  }
}
