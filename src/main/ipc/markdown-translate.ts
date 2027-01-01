import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from './lazy-ipc-handle-group'
import type { Store } from '../persistence/loading-store/store'
import type { CommitMessageAgentEnvironmentResolvers } from '../text-generation/execution/commit-message-agent-environment'
import { isFullTrustUIRendererMainFrame } from './ui'
import { isDesktopLoginAuthenticated } from '../auth/desktop-login-store'
import { isTuiAgent } from '../../shared/agent-launch/catalog/tui-agent-config'
import {
  MARKDOWN_TRANSLATE_CHANNELS,
  MARKDOWN_TRANSLATE_MAX_CHARS,
  type MarkdownTranslateAgentPick,
  type MarkdownTranslateOutcome,
  type MarkdownTranslateRequest
} from '../../shared/markdown-translate/markdown-translate-types'
import {
  cancelMarkdownTranslate,
  translateMarkdown
} from '../markdown-translate/markdown-translate-service'
import { showTranslationResult } from '../window/translation-result-window'
import { translateMain } from '../i18n/main-i18n'

const MAX_FIELD_CHARS = 4_096
// One run per file, so a double click cannot start two agents.
const runningFiles = new Set<string>()

function isValidAgentPick(agent: unknown): agent is MarkdownTranslateAgentPick {
  return agent === null || agent === 'google' || (typeof agent === 'string' && isTuiAgent(agent))
}

function readRequest(value: unknown): MarkdownTranslateRequest | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const { requestId, fileKey, fileName, text, agent }: Record<string, unknown> = Object.fromEntries(
    Object.entries(value)
  )
  if (
    typeof requestId !== 'string' ||
    typeof fileKey !== 'string' ||
    typeof fileName !== 'string' ||
    typeof text !== 'string' ||
    requestId.length > 128 ||
    fileKey.length === 0 ||
    fileKey.length > MAX_FIELD_CHARS ||
    fileName.length > MAX_FIELD_CHARS ||
    text.length > MARKDOWN_TRANSLATE_MAX_CHARS ||
    !isValidAgentPick(agent)
  ) {
    return null
  }
  return { requestId, fileKey, fileName, text, agent }
}

export function registerMarkdownTranslateHandlers(
  store: Store,
  agentEnvResolvers?: CommitMessageAgentEnvironmentResolvers,
  ipc: IpcHandleRegistrar = ipcMain
): void {
  ipc.handle(
    MARKDOWN_TRANSLATE_CHANNELS.run,
    async (event, raw: unknown): Promise<MarkdownTranslateOutcome> => {
      const request = readRequest(raw)
      if (!request || !isFullTrustUIRendererMainFrame(event) || !isDesktopLoginAuthenticated()) {
        return {
          status: 'failed',
          reason: 'The translation request was rejected.',
          code: 'unknown'
        }
      }
      if (runningFiles.has(request.fileKey)) {
        return {
          status: 'failed',
          reason: 'This file is already being translated.',
          code: 'unknown'
        }
      }
      runningFiles.add(request.fileKey)
      try {
        const run = await translateMarkdown(request, {
          getSettings: () => store.getSettings(),
          getAgentEnvResolvers: () => agentEnvResolvers,
          googleLabel: translateMain('markdownTranslate.googleLabel', 'Google Translate'),
          onProgress: (done, total) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send(MARKDOWN_TRANSLATE_CHANNELS.progress, {
                requestId: request.requestId,
                done,
                total
              })
            }
          }
        })
        if (run.outcome.status === 'done' && run.markdown !== undefined) {
          showTranslationResult(request.fileKey, {
            title: translateMain(
              'native.dialog.markdownTranslateTitle',
              '{{file}} translation · {{agent}}',
              {
                file: request.fileName,
                agent: run.outcome.agentLabel
              }
            ),
            markdown: run.markdown,
            copyLabel: translateMain('native.dialog.markdownTranslateCopy', 'Copy all'),
            copiedLabel: translateMain('native.dialog.markdownTranslateCopied', 'Copied')
          })
        }
        return run.outcome
      } finally {
        runningFiles.delete(request.fileKey)
      }
    }
  )
  ipc.handle(MARKDOWN_TRANSLATE_CHANNELS.cancel, (event, requestId: unknown) => {
    if (isFullTrustUIRendererMainFrame(event) && typeof requestId === 'string') {
      cancelMarkdownTranslate(requestId)
    }
  })
}
