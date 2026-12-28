import { useCallback, useEffect, useRef, useState } from 'react'
import type { WikiDocumentView, WikiHomeView } from '../../../../shared/wiki/wiki-home'

export type WikiHomeState = {
  home: WikiHomeView | null
  failed: boolean
  selectedPath: string | null
  document: WikiDocumentView | null
  select: (path: string | null) => void
  /** Reads the list and the open document again. */
  refresh: () => void
}

/** Reads again when the window regains focus: the files change outside the app. */
export function useWikiHome(initialPath: string | null): WikiHomeState {
  const [home, setHome] = useState<WikiHomeView | null>(null)
  const [failed, setFailed] = useState(false)
  const [selectedPath, setSelectedPath] = useState<string | null>(initialPath)
  const [document, setDocument] = useState<WikiDocumentView | null>(null)
  const [revision, setRevision] = useState(0)
  const [documentRevision, setDocumentRevision] = useState(0)
  const homeRequest = useRef(0)

  useEffect(() => {
    const request = ++homeRequest.current
    window.api.wiki
      .readHome()
      .then((next) => {
        if (request === homeRequest.current) {
          setHome(next)
          setFailed(false)
        }
      })
      .catch((error) => {
        console.error('[wiki] listing failed', error)
        if (request === homeRequest.current) {
          setFailed(true)
        }
      })
  }, [revision])

  useEffect(() => {
    const reload = (): void => setRevision((value) => value + 1)
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [])

  useEffect(() => {
    if (selectedPath === null) {
      return
    }
    let stale = false
    window.api.wiki
      .readDocument(selectedPath)
      .catch((error): WikiDocumentView => {
        console.error('[wiki] document read failed', error)
        return { ok: false, path: selectedPath, reason: 'unreadable' }
      })
      .then((next) => {
        if (!stale) {
          setDocument(next)
        }
      })
    return () => {
      stale = true
    }
  }, [selectedPath, revision, documentRevision])

  const select = useCallback((path: string | null) => {
    setSelectedPath(path)
    // Picking a row is also how the reader retries or refreshes it.
    setDocumentRevision((value) => value + 1)
  }, [])

  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  return {
    refresh,
    home,
    failed,
    selectedPath,
    document: document?.path === selectedPath ? document : null,
    select
  }
}
