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
  const run = useCallback(async (request: () => Promise<WikiSettingsView>) => {
    setBusy(true)
    try {
      setView(await request())
      setFailed(false)
    } catch (error) {
      console.error('[wiki-settings] request failed', error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }, [])
  useEffect(() => {
    void run(() => window.api.wiki.read())
  }, [run])
  return { view, busy, failed, run }
}
