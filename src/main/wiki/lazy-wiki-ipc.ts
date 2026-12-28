import { registerLazyIpcHandleGroup } from '../ipc/lazy-ipc-handle-group'

const WIKI_IPC_CHANNELS = [
  'wiki:read',
  'wiki:chooseFolder',
  'wiki:disconnect',
  'wiki:setIncluded',
  'wiki:resetSettings',
  'wiki:readHome',
  'wiki:readDocument',
  'wiki:readForEdit',
  'wiki:writeDocument',
  'wiki:readDrafts',
  'wiki:saveDraft',
  'wiki:clearDraft',
  'wiki:readBacklinks',
  'wiki:planFileChange',
  'wiki:applyFileChange',
  'wiki:retryLinkUpdate',
  'wiki:reveal'
] as const

export function registerLazyWikiHandlers(): void {
  registerLazyIpcHandleGroup(WIKI_IPC_CHANNELS, async (ipc) => {
    const { registerWikiHandlers } = await import('./wiki-ipc')
    registerWikiHandlers(ipc)
  })
}
