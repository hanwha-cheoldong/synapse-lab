import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import { registerLazyIpcHandleGroup } from './lazy-ipc-handle-group'
import { MARKDOWN_TRANSLATE_CHANNELS } from '../../shared/markdown-translate/markdown-translate-types'

export function registerLazyMarkdownTranslateHandlers(
  store: Store,
  agentEnvResolvers?: CommitMessageAgentEnvironmentResolvers
): void {
  registerLazyIpcHandleGroup(
    [MARKDOWN_TRANSLATE_CHANNELS.run, MARKDOWN_TRANSLATE_CHANNELS.cancel],
    async (ipc) => {
      const { registerMarkdownTranslateHandlers } = await import('./markdown-translate')
      registerMarkdownTranslateHandlers(store, agentEnvResolvers, ipc)
    }
  )
}
