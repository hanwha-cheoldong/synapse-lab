import { Suspense, useEffect, useRef } from 'react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { requestWikiLeave, useWikiEditSession } from './wiki-edit-session'
import { installWikiEditGuards } from './wiki-edit-drafts'

const WikiEditDialogs = lazy(() => import('./WikiEditDialogs'))

/**
 * Asks about unsaved wiki edits after a sidebar item or shortcut already changed the screen.
 * The edit is kept meanwhile; staying returns to the wiki.
 */
export default function WikiEditGate(): React.JSX.Element | null {
  const activeView = useAppStoreKey('activeView')
  const editing = useWikiEditSession((state) => state.session !== null)
  const previousView = useRef(activeView)
  useEffect(() => installWikiEditGuards(), [])
  useEffect(() => {
    const left = previousView.current === 'wiki' && activeView !== 'wiki'
    previousView.current = activeView
    if (left) {
      void requestWikiLeave().then((done) => {
        if (!done) {
          appStoreActions.openWikiPage()
        }
      })
    }
  }, [activeView])
  return editing ? (
    <Suspense fallback={null}>
      <WikiEditDialogs />
    </Suspense>
  ) : null
}
