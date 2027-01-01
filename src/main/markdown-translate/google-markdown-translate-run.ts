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
import { MARKDOWN_TRANSLATE_GOOGLE_CHUNK_CHARS } from '../../shared/markdown-translate/markdown-translate-types'
import { translateChunkWithGoogle, type GoogleTranslateFetch } from './google-translate-client'
import type { MarkdownTranslateRun } from './markdown-translate-service'

function waitWithAbort(ms: number, signal: AbortSignal): Promise<boolean> {
  if (ms <= 0) {
    return Promise.resolve(!signal.aborted)
  }
  if (signal.aborted) {
    return Promise.resolve(false)
  }
  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer)
      resolve(false)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve(true)
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export async function runGoogleMarkdownTranslation(input: {
  text: string
  signal: AbortSignal
  agentLabel: string
  delayMs: number
  fetchImpl?: GoogleTranslateFetch
  timeoutMs?: number
  onProgress: (done: number, total: number) => void
}): Promise<MarkdownTranslateRun> {
  const { signal, agentLabel, delayMs } = input
  // Protect before splitting so frontmatter and code blocks are never cut across chunks.
  const { text: protectedText, segments } = protectMarkdown(input.text)
  const chunks = splitMarkdownForTranslation(protectedText, MARKDOWN_TRANSLATE_GOOGLE_CHUNK_CHARS)
  const todo = chunks.filter((chunk) => hasTranslatableText(chunk.body))
  const translated = chunks.map((chunk) => ({ ...chunk }))
  let done = 0
  input.onProgress(0, todo.length)
  for (const [position, chunk] of translated.entries()) {
    if (signal.aborted) {
      return { outcome: { status: 'canceled' } }
    }
    if (!hasTranslatableText(chunk.body)) {
      continue
    }
    if (done > 0 && delayMs > 0) {
      const proceed = await waitWithAbort(delayMs, signal)
      if (!proceed) {
        return { outcome: { status: 'canceled' } }
      }
    }
    const source = chunk.body
    const result = await translateChunkWithGoogle(source, {
      fetchImpl: input.fetchImpl,
      signal,
      timeoutMs: input.timeoutMs
    })
    if (!result.ok) {
      if (result.canceled || signal.aborted) {
        return { outcome: { status: 'canceled' } }
      }
      return {
        outcome: {
          status: 'failed',
          reason: result.reason,
          code: result.code,
          ...(todo.length > 1 ? { chunk: { index: done + 1, total: todo.length } } : {})
        }
      }
    }
    // Q4(b): any corrupted protection token fails the whole run so the result window never opens.
    if (!result.text.trim() || !tokensPreserved(source, result.text)) {
      return {
        outcome: {
          status: 'failed',
          reason: !result.text.trim()
            ? `${agentLabel} returned no text.`
            : 'Google Translate altered text that must stay as is.',
          code: !result.text.trim() ? 'invalidResponse' : 'tokensChanged',
          ...(todo.length > 1 ? { chunk: { index: done + 1, total: todo.length } } : {})
        }
      }
    }
    translated[position] = { ...chunk, body: adoptSourceWhitespace(source, result.text) }
    done += 1
    input.onProgress(done, todo.length)
  }
  return {
    outcome: { status: 'done', agentLabel },
    markdown: restoreMarkdown(joinTranslatedChunks(translated), segments),
    agentLabel
  }
}
