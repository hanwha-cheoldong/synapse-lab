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
import {
  MARKDOWN_TRANSLATE_MAX_CHARS,
  type MarkdownTranslateAgentPick
} from '../../../../shared/markdown-translate/markdown-translate-types'
import { markdownTranslateFailureMessage } from './markdown-translate-failure-message'
import {
  finishMarkdownTranslateRun,
  getMarkdownTranslateRun,
  startMarkdownTranslateRun,
  updateMarkdownTranslateRun,
  useMarkdownTranslateRun
} from './markdown-translate-store'

export type TranslateBlockReason = 'detecting' | 'noAgent' | 'noContent' | null
const ACTION_TOAST_DURATION_MS = 15_000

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

async function runTranslation(input: {
  file: OpenFile
  fileKey: string
  text: string
  agent: TuiAgent | 'google'
  fallbackAi: TuiAgent | null
  t: TranslateFn
}): Promise<void> {
  const { file, fileKey, t, agent, fallbackAi } = input
  const isGoogle = agent === 'google'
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
      agent
    })
    if (outcome.status === 'unavailable') {
      toast.error(t('markdownTranslate.unavailable', 'No AI is available for translation.'))
    } else if (outcome.status === 'failed') {
      const known = markdownTranslateFailureMessage(t, outcome.code, isGoogle)
      const where = outcome.chunk
        ? t(
            'markdownTranslate.failedPart',
            'Translation failed at part {{index}} of {{total}}.',
            outcome.chunk
          )
        : t('markdownTranslate.failed', 'Translation failed.')
      const description =
        known ??
        (isGoogle
          ? t(
              'markdownTranslate.reason.googleUnknown',
              'Google Translate reported an error: {{detail}}',
              { detail: outcome.reason.slice(0, 300) }
            )
          : t('markdownTranslate.reason.unknown', 'The AI reported an error: {{detail}}', {
              detail: outcome.reason.slice(0, 300)
            }))
      // Q3(a): one-off manual retry with AI; never overwrites the remembered Google choice or auto-switches.
      if (isGoogle && fallbackAi) {
        toast.error(where, {
          description,
          duration: ACTION_TOAST_DURATION_MS,
          action: {
            label: t('markdownTranslate.retryWithAi', 'Translate with AI'),
            onClick: () => {
              if (!getMarkdownTranslateRun(fileKey)) {
                void runTranslation({
                  file,
                  fileKey,
                  text: input.text,
                  agent: fallbackAi,
                  fallbackAi: null,
                  t
                })
              }
            }
          }
        })
      } else {
        toast.error(where, { description })
      }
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
  const remembered: MarkdownTranslateAgentPick = settings?.markdownTranslateAgent ?? null
  const useGoogle = remembered === 'google'
  const rememberedAi = remembered === 'google' ? null : remembered
  const rememberedUsable = rememberedAi !== null && available.includes(rememberedAi)
  const effectiveAgent = resolveTranslateAgent({
    remembered: rememberedAi,
    defaultAgent: settings?.defaultTuiAgent,
    available
  })

  // Q1(a): keep button enabled when Google is picked or when no AI is installed under default mode.
  const blockReason: TranslateBlockReason = useGoogle
    ? !loaded
      ? 'noContent'
      : null
    : installed === null
      ? 'detecting'
      : !loaded
        ? 'noContent'
        : null

  const selectAgent = useCallback(
    (agent: MarkdownTranslateAgentPick) => {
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
    if (getMarkdownTranslateRun(fileKey)) {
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
    if (useGoogle) {
      await runTranslation({
        file,
        fileKey,
        text,
        agent: 'google',
        fallbackAi: effectiveAgent,
        t
      })
      return
    }
    if (!effectiveAgent) {
      // Q1(a): guide user to manually switch to Google Translate when no AI is available.
      toast.error(t('markdownTranslate.unavailable', 'No AI is available for translation.'), {
        description: t(
          'markdownTranslate.noAiSwitchHint',
          'You can switch to free Google Translate instead.'
        ),
        duration: ACTION_TOAST_DURATION_MS,
        action: {
          label: t('markdownTranslate.switchToGoogle', 'Switch to Google Translate'),
          onClick: () => {
            selectAgent('google')
            if (!getMarkdownTranslateRun(fileKey)) {
              void runTranslation({
                file,
                fileKey,
                text,
                agent: 'google',
                fallbackAi: null,
                t
              })
            }
          }
        }
      })
      return
    }
    await runTranslation({
      file,
      fileKey,
      text,
      agent: effectiveAgent,
      fallbackAi: null,
      t
    })
  }, [effectiveAgent, file, fileKey, readText, selectAgent, t, useGoogle])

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
