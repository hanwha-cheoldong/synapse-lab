import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  getCommitMessageAgentSpec,
  getCommitMessageModel
} from '../../shared/source-control/ai/generation/commit-message-agent-spec'
import type { ResolvedSourceControlAiGenerationParams } from '../../shared/source-control/ai/source-control-ai-operation-resolution'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import {
  listTranslateAgents,
  resolveTranslateAgent
} from '../../shared/markdown-translate/markdown-translate-agents'
import {
  adoptSourceWhitespace,
  joinTranslatedChunks,
  splitMarkdownForTranslation
} from '../../shared/markdown-translate/markdown-translate-chunks'
import {
  hasTranslatableText,
  protectMarkdown,
  restoreMarkdown,
  tokensPreserved
} from '../../shared/markdown-translate/markdown-translate-protect'
import {
  buildMarkdownTranslatePrompt,
  stripAnswerFence
} from '../../shared/markdown-translate/markdown-translate-prompt'
import {
  classifyTranslateFailure,
  type MarkdownTranslateFailureCode
} from '../../shared/markdown-translate/markdown-translate-failure'
import {
  MARKDOWN_TRANSLATE_CHUNK_CHARS,
  MARKDOWN_TRANSLATE_CHUNK_TIMEOUT_MS,
  MARKDOWN_TRANSLATE_GOOGLE_CHUNK_DELAY_MS,
  type MarkdownTranslateAgentPick,
  type MarkdownTranslateOutcome
} from '../../shared/markdown-translate/markdown-translate-types'
import type { GoogleTranslateFetch } from './google-translate-client'
import { runGoogleMarkdownTranslation } from './google-markdown-translate-run'
import { runGenerationRequest } from '../text-generation/agent-generation-request'
import { spawnSourceControlAgent } from '../text-generation/execution/source-control-agent-launch'
import {
  prepareLocalCommitMessageAgentEnv,
  type CommitMessageAgentEnvironmentResolvers
} from '../text-generation/execution/commit-message-agent-environment'
import { cancelLocalGeneration } from '../text-generation/execution/source-control-generation-lanes'
// oxlint-disable-next-line no-restricted-imports -- policy filter over the whole catalog; the renderer sends the installed pick
import { TUI_AGENT_AUTO_PICK_ORDER } from '../../shared/agent-launch/catalog/tui-agent-selection'

export type MarkdownTranslateDeps = {
  getSettings: () => Pick<
    GlobalSettings,
    'defaultTuiAgent' | 'disabledTuiAgents' | 'agentCmdOverrides' | 'markdownTranslateAgent'
  >
  getAgentEnvResolvers: () => CommitMessageAgentEnvironmentResolvers | undefined
  onProgress: (done: number, total: number) => void
  googleFetch?: GoogleTranslateFetch
  googleChunkDelayMs?: number
  googleTimeoutMs?: number
  googleLabel?: string
}

type Active = { cancel: () => void }
const activeByRequest = new Map<string, Active>()
const MAX_ATTEMPTS = 2
// One folder for every run, so the agent reads no project and keeps one history bucket.
const translateFolder = (): string => join(tmpdir(), 'synapse-lab-markdown-translate')

export function cancelMarkdownTranslate(requestId: string): void {
  activeByRequest.get(requestId)?.cancel()
}

function generationParams(
  agentId: TuiAgent,
  settings: ReturnType<MarkdownTranslateDeps['getSettings']>
): ResolvedSourceControlAiGenerationParams | null {
  const spec = getCommitMessageAgentSpec(agentId)
  const model = spec && getCommitMessageModel(agentId, spec.defaultModelId)
  if (!spec || !model) {
    return null
  }
  const override = settings.agentCmdOverrides?.[agentId]?.trim()
  return {
    agentId,
    model: model.id,
    usesOrcaDefaultModel: true,
    thinkingLevel: model.defaultThinkingLevel,
    commandInputTemplate: '{basePrompt}',
    ...(override ? { agentCommandOverride: override } : {})
  }
}

export type MarkdownTranslateRun = {
  outcome: MarkdownTranslateOutcome
  markdown?: string
  agentLabel?: string
}

async function translateMarkdownWithGoogle(
  input: { requestId: string; text: string },
  deps: MarkdownTranslateDeps
): Promise<MarkdownTranslateRun> {
  const controller = new AbortController()
  activeByRequest.set(input.requestId, {
    cancel: () => controller.abort()
  })
  try {
    return await runGoogleMarkdownTranslation({
      text: input.text,
      signal: controller.signal,
      agentLabel: deps.googleLabel ?? 'Google Translate',
      delayMs: deps.googleChunkDelayMs ?? MARKDOWN_TRANSLATE_GOOGLE_CHUNK_DELAY_MS,
      fetchImpl: deps.googleFetch,
      timeoutMs: deps.googleTimeoutMs,
      onProgress: deps.onProgress
    })
  } catch (error) {
    if (controller.signal.aborted) {
      return { outcome: { status: 'canceled' } }
    }
    return {
      outcome: {
        status: 'failed',
        reason: error instanceof Error ? error.message : String(error),
        code: 'unknown'
      }
    }
  } finally {
    activeByRequest.delete(input.requestId)
  }
}

export async function translateMarkdown(
  input: { requestId: string; text: string; agent: MarkdownTranslateAgentPick },
  deps: MarkdownTranslateDeps
): Promise<MarkdownTranslateRun> {
  const settings = deps.getSettings()
  const useGoogle =
    input.agent === 'google' ||
    (input.agent === null && settings.markdownTranslateAgent === 'google')
  if (useGoogle) {
    return translateMarkdownWithGoogle(input, deps)
  }
  const rememberedAi =
    settings.markdownTranslateAgent === 'google' ? null : settings.markdownTranslateAgent
  // The renderer lists installed agents and sends its pick; here only policy (tool-free, enabled) is enforced.
  const available = listTranslateAgents(TUI_AGENT_AUTO_PICK_ORDER, settings.disabledTuiAgents)
  const agentId = resolveTranslateAgent({
    remembered: rememberedAi,
    explicit: input.agent === 'google' ? null : input.agent,
    defaultAgent: settings.defaultTuiAgent,
    available
  })
  const params = agentId ? generationParams(agentId, settings) : null
  if (!agentId || !params) {
    return { outcome: { status: 'unavailable' } }
  }
  const agentLabel = getCommitMessageAgentSpec(agentId)?.label ?? agentId
  const cwd = translateFolder()
  const laneId = randomUUID()
  const stop = Promise.withResolvers<'canceled'>()
  let canceled = false
  activeByRequest.set(input.requestId, {
    cancel: () => {
      canceled = true
      cancelLocalGeneration('translation', cwd, laneId)
      stop.resolve('canceled')
    }
  })
  try {
    const { text: protectedText, segments } = protectMarkdown(input.text)
    const chunks = splitMarkdownForTranslation(protectedText, MARKDOWN_TRANSLATE_CHUNK_CHARS)
    const todo = chunks.filter((chunk) => hasTranslatableText(chunk.body))
    const prepared = await Promise.race([
      prepareLocalCommitMessageAgentEnv(agentId, deps.getAgentEnvResolvers()),
      stop.promise
    ])
    if (typeof prepared === 'string') {
      return { outcome: { status: 'canceled' } }
    }
    if (!prepared.ok) {
      return {
        outcome: {
          status: 'failed',
          reason: prepared.error,
          code: classifyTranslateFailure({ error: prepared.error })
        }
      }
    }
    await mkdir(cwd, { recursive: true })
    const translated = chunks.map((chunk) => ({ ...chunk }))
    let done = 0
    deps.onProgress(0, todo.length)
    for (const [position, chunk] of translated.entries()) {
      if (!hasTranslatableText(chunk.body)) {
        continue
      }
      const source = chunk.body
      let failure = 'The AI changed protected text. Try again.'
      let failureCode: MarkdownTranslateFailureCode = 'tokensChanged'
      let answer: string | null = null
      for (let attempt = 0; attempt < MAX_ATTEMPTS && answer === null; attempt += 1) {
        const generation = runGenerationRequest({
          params,
          prompt: buildMarkdownTranslatePrompt(source, { index: done, total: todo.length }),
          target: {
            kind: 'local',
            cwd,
            laneId,
            ...(prepared.env ? { env: prepared.env } : {})
          },
          operation: 'translation',
          spawnAgent: spawnSourceControlAgent,
          timeoutMs: MARKDOWN_TRANSLATE_CHUNK_TIMEOUT_MS
        })
        const outcome = await Promise.race([generation, stop.promise])
        if (typeof outcome === 'string' || canceled) {
          return { outcome: { status: 'canceled' } }
        }
        if (!outcome.success) {
          if (outcome.canceled) {
            return { outcome: { status: 'canceled' } }
          }
          return {
            outcome: {
              status: 'failed',
              reason: outcome.error,
              code: classifyTranslateFailure(outcome),
              ...(todo.length > 1 ? { chunk: { index: done + 1, total: todo.length } } : {})
            }
          }
        }
        const candidate = stripAnswerFence(outcome.rawOutput)
        if (candidate.trim() && tokensPreserved(source, candidate)) {
          answer = candidate
        } else if (!candidate.trim()) {
          failure = `${agentLabel} returned no text.`
          failureCode = 'unknown'
        }
      }
      if (answer === null) {
        return {
          outcome: {
            status: 'failed',
            reason: failure,
            code: failureCode,
            ...(todo.length > 1 ? { chunk: { index: done + 1, total: todo.length } } : {})
          }
        }
      }
      translated[position] = { ...chunk, body: adoptSourceWhitespace(source, answer) }
      done += 1
      deps.onProgress(done, todo.length)
    }
    return {
      outcome: { status: 'done', agentLabel },
      markdown: restoreMarkdown(joinTranslatedChunks(translated), segments),
      agentLabel
    }
  } catch (error) {
    return {
      outcome: {
        status: 'failed',
        reason: error instanceof Error ? error.message : String(error),
        code: 'unknown'
      }
    }
  } finally {
    activeByRequest.delete(input.requestId)
    if (canceled) {
      cancelLocalGeneration('translation', cwd, laneId)
    }
  }
}
