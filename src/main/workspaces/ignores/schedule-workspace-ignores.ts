import { runAfterFirstWindowShown } from '../../startup/main-window/first-window-deferral'

import type { ensureRegisteredWorkspaceIgnores } from './ensure-workspace-ignores'

type IgnoreStore = Parameters<typeof ensureRegisteredWorkspaceIgnores>[0]

export function scheduleRegisteredWorkspaceIgnores(store: IgnoreStore, fallbackMs: number): void {
  runAfterFirstWindowShown(() => {
    void import('./ensure-workspace-ignores')
      .then(({ ensureRegisteredWorkspaceIgnores }) => ensureRegisteredWorkspaceIgnores(store))
      .catch(() => {})
  }, fallbackMs)
}
