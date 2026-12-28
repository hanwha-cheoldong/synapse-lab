import { create } from 'zustand'
import type { WikiLinkUpdate } from '../../../../../shared/wiki/wiki-file-change'

export type WikiFileAction = 'rename' | 'move' | 'delete'

export const useWikiFileAction = create<{
  request: { action: WikiFileAction; path: string } | null
  /** Links left unfixed after a rename or move. */
  report: (WikiLinkUpdate & { planId: string }) | null
}>(() => ({ request: null, report: null }))

export function requestWikiFileAction(action: WikiFileAction, path: string): void {
  useWikiFileAction.setState({ request: { action, path } })
}

export const closeWikiFileAction = (): void => useWikiFileAction.setState({ request: null })
