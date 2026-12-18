import { appStoreActions } from '@/store/actions'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { useTranslate } from '@/i18n/use-translate'
import type { OpenFile } from '@/store/slices/editor/types/open-file'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'
import {
  listTranslateAgents,
  resolveTranslateAgent
} from '../../../../shared/markdown-translate/markdown-translate-agents'
import type { MarkdownTranslateFailureCode } from '../../../../shared/markdown-translate/markdown-translate-failure'
import { MARKDOWN_TRANSLATE_MAX_CHARS } from '../../../../shared/markdown-translate/markdown-translate-types'
import {
  finishMarkdownTranslateRun,
  getMarkdownTranslateRun,
  startMarkdownTranslateRun,
  updateMarkdownTranslateRun,
  useMarkdownTranslateRun
} from './markdown-translate-store'

export type TranslateBlockReason = 'detecting' | 'noAgent' | 'noContent' | null

export function translateFileKey(file: OpenFile): string {
  return `${file.worktreeId}\0${file.filePath}`
}

function fileDisplayName(file: OpenFile): string {
  const path = file.relativePath || file.filePath
  return path.split(/[\\/]/).at(-1) || path
}

/** What the editor holds now: unsaved edits first, else the loaded file. */
export function readTranslateSourceText(
  file: OpenFile,
  editorDrafts: Readonly<Record<string, string>>,
  fileContents: Readonly<Record<string, { content?: string }>>
): string | null {
  const sourceId =
    file.mode === 'markdown-preview' ? (file.markdownPreviewSourceFileId ?? file.filePath) : file.id
  return editorDrafts[sourceId] ?? fileContents[file.id]?.content ?? null
}

type TranslateFn = ReturnType<typeof useTranslate>

/** Korean cause for the common failures; null leaves the agent's own text as the detail. */
function failureMessage(t: TranslateFn, code: MarkdownTranslateFailureCode): string | null {
  switch (code) {
    case 'notLoggedIn':
      return t(
        'markdownTranslate.reason.notLoggedIn',
        'The AI is not signed in. Sign in to it in a terminal, then try again.'
      )
    case 'timedOut':
      return t(
        'markdownTranslate.reason.timedOut',
        'The AI took too long to answer. Try again, or pick another AI.'
      )
    case 'notInstalled':
      return t(
        'markdownTranslate.reason.notInstalled',
        'The AI could not be started. Check that it is installed.'
      )
    case 'tokensChanged':
      return t(
        'markdownTranslate.reason.tokensChanged',
        'The AI altered text that must stay as is (code, links). Try again.'
      )
    case 'tooLong':
      return t('markdownTranslate.reason.tooLong', 'The document is too long for this AI.')
    case 'unknown':
      return null
  }
}

async function runTranslation(input: {
  file: OpenFile
  fileKey: string
  text: string
  agent: TuiAgent
  t: TranslateFn
}): Promise<void> {
  const { file, fileKey, t } = input
  const requestId = createNonSecureContextUuid()
  startMarkdownTranslateRun(fileKey, requestId)
  const stopProgress = window.api.markdownTranslate.onProgress((progress) => {
    if (progress.requestId === requestId) {
      updateMarkdownTranslateRun(fileKey, { done: progress.done, total: progress.total })
    }
  })
  try {
    const outcome = await window.api.markdownTranslate.run({
      requestId,
      fileKey,
      fileName: fileDisplayName(file),
      text: input.text,
      agent: input.agent
    })
    if (outcome.status === 'unavailable') {
      toast.error(t('markdownTranslate.unavailable', 'No AI is available for translation.'))
    } else if (outcome.status === 'failed') {
      const known = failureMessage(t, outcome.code)
      const where = outcome.chunk
        ? t(
            'markdownTranslate.failedPart',
            'Translation failed at part {{index}} of {{total}}.',
            outcome.chunk
          )
        : t('markdownTranslate.failed', 'Translation failed.')
      toast.error(where, {
        description:
          known ??
          t('markdownTranslate.reason.unknown', 'The AI reported an error: {{detail}}', {
            detail: outcome.reason.slice(0, 300)
          })
      })
    }
  } catch (error) {
    toast.error(t('markdownTranslate.failed', 'Translation failed.'), {
      description: (error instanceof Error ? error.message : String(error)).slice(0, 300)
    })
  } finally {
    stopProgress()
    finishMarkdownTranslateRun(fileKey)
  }
}

export function useMarkdownTranslate(file: OpenFile, readText: () => string | null) {
  const t = useTranslate()
  const fileKey = translateFileKey(file)
  const run = useMarkdownTranslateRun(fileKey)
  const settings = useAppStoreKey('settings')
  const ensureNativeDetectedAgents = appStoreActions.ensureNativeDetectedAgents
  const updateSettings = appStoreActions.updateSettings
  const loaded = readText() !== null
  const [installed, setInstalled] = useState<TuiAgent[] | null>(null)

  useEffect(() => {
    let live = true
    void ensureNativeDetectedAgents().then(
      (ids) => live && setInstalled(ids),
      () => live && setInstalled([])
    )
    return () => {
      live = false
    }
  }, [ensureNativeDetectedAgents])

  const available = useMemo(
    () => (installed ? listTranslateAgents(installed, settings?.disabledTuiAgents) : []),
    [installed, settings?.disabledTuiAgents]
  )
  const remembered = settings?.markdownTranslateAgent ?? null
  const rememberedUsable = remembered !== null && available.includes(remembered)
  const effectiveAgent = resolveTranslateAgent({
    remembered,
    defaultAgent: settings?.defaultTuiAgent,
    available
  })

  const blockReason: TranslateBlockReason =
    installed === null
      ? 'detecting'
      : effectiveAgent === null
        ? 'noAgent'
        : !loaded
          ? 'noContent'
          : null

  const selectAgent = useCallback(
    (agent: TuiAgent | null) => {
      void updateSettings({ markdownTranslateAgent: agent })
    },
    [updateSettings]
  )

  const cancel = useCallback(() => {
    const active = getMarkdownTranslateRun(fileKey)
    if (active && !active.canceling) {
      updateMarkdownTranslateRun(fileKey, { canceling: true })
      void window.api.markdownTranslate.cancel(active.requestId)
    }
  }, [fileKey])

  const translate = useCallback(async () => {
    if (getMarkdownTranslateRun(fileKey) || !effectiveAgent) {
      return
    }
    const text = readText()
    if (text === null || text.length > MARKDOWN_TRANSLATE_MAX_CHARS) {
      toast.error(
        text === null
          ? t('markdownTranslate.noContent', 'The document is not loaded yet.')
          : t('markdownTranslate.tooLarge', 'The document is too large to translate.')
      )
      return
    }
    await runTranslation({ file, fileKey, text, agent: effectiveAgent, t })
  }, [effectiveAgent, file, fileKey, readText, t])

  return {
    run,
    available,
    effectiveAgent,
    remembered,
    rememberedUsable,
    blockReason,
    translate,
    cancel,
    selectAgent
  }
}
