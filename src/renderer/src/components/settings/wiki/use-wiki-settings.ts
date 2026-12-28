import { useCallback, useEffect, useState } from 'react'
import type { WikiSettingsView } from '../../../../../shared/wiki/wiki-settings'

export function useWikiSettings(): {
  view: WikiSettingsView | null
  busy: boolean
  failed: boolean
  run: (request: () => Promise<WikiSettingsView>) => Promise<void>
} {
  const [view, setView] = useState<WikiSettingsView | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // Promise chaining: React Compiler cannot compile try/finally.
  const run = useCallback((request: () => Promise<WikiSettingsView>): Promise<void> => {
    setBusy(true)
    return request()
      .then((next) => {
        setView(next)
        setFailed(false)
      })
      .catch((error) => {
        console.error('[wiki-settings] request failed', error)
        setFailed(true)
      })
      .finally(() => setBusy(false))
  }, [])
  useEffect(() => {
    void run(() => window.api.wiki.read())
  }, [run])
  return { view, busy, failed, run }
}
