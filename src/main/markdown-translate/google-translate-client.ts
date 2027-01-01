import { errorMessage } from '../../shared/errors/error-message'
import type { MarkdownTranslateFailureCode } from '../../shared/markdown-translate/markdown-translate-failure'
import {
  MARKDOWN_TRANSLATE_GOOGLE_MAX_RESPONSE_BYTES,
  MARKDOWN_TRANSLATE_GOOGLE_TIMEOUT_MS
} from '../../shared/markdown-translate/markdown-translate-types'
import { getMainHttpClient } from '../network/http-client'

export const GOOGLE_TRANSLATE_ENDPOINT =
  'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ko&dt=t'

export type GoogleTranslateFetch = (url: string, init?: RequestInit) => Promise<Response>

export type GoogleTranslateChunkResult =
  | { ok: true; text: string }
  | { ok: false; canceled: true }
  | { ok: false; canceled: false; code: MarkdownTranslateFailureCode; reason: string }

export type GoogleTranslateOptions = {
  fetchImpl?: GoogleTranslateFetch
  signal?: AbortSignal
  timeoutMs?: number
  maxResponseBytes?: number
  targetLang?: string
}

const HTML_BLOCK_PATTERN = /^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b)/i
const CAPTCHA_PATTERN = /\b(?:sorry|captcha|unusual traffic)\b/i

function isHtmlContentType(response: Response): boolean {
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  return contentType.includes('text/html') || contentType.includes('application/xhtml+xml')
}

function isRedirectError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false
  }
  return /redirect/i.test(error.message)
}

function buildEndpoint(targetLang?: string): string {
  if (!targetLang || targetLang === 'ko') {
    return GOOGLE_TRANSLATE_ENDPOINT
  }
  const url = new URL(GOOGLE_TRANSLATE_ENDPOINT)
  url.searchParams.set('tl', targetLang)
  return url.toString()
}

async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number
): Promise<
  { ok: true; text: string } | { ok: false; code: MarkdownTranslateFailureCode; reason: string }
> {
  const contentLength = response.headers.get('content-length')
  if (contentLength) {
    const parsedLength = Number(contentLength)
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return {
        ok: false,
        code: 'invalidResponse',
        reason: `Google Translate response exceeded ${maxBytes} bytes.`
      }
    }
  }
  if (!response.body) {
    return { ok: true, text: '' }
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let totalBytes = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel()
        return {
          ok: false,
          code: 'invalidResponse',
          reason: `Google Translate response exceeded ${maxBytes} bytes.`
        }
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
    return { ok: true, text }
  } finally {
    reader.releaseLock()
  }
}

function parseGoogleTranslateJson(body: string): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return null
  }
  if (!Array.isArray(parsed) || !Array.isArray(parsed[0])) {
    return null
  }
  const segments: string[] = []
  for (const item of parsed[0]) {
    if (Array.isArray(item) && typeof item[0] === 'string') {
      segments.push(item[0])
    }
  }
  return segments.join('')
}

/** Sends one chunk to the unofficial Google Translate endpoint over POST form-urlencoded. Never retries on 429 or blocks, and never logs source text. */
export async function translateChunkWithGoogle(
  text: string,
  options: GoogleTranslateOptions = {}
): Promise<GoogleTranslateChunkResult> {
  const {
    fetchImpl = (url, init) => getMainHttpClient().fetch(url, init),
    signal,
    timeoutMs = MARKDOWN_TRANSLATE_GOOGLE_TIMEOUT_MS,
    maxResponseBytes = MARKDOWN_TRANSLATE_GOOGLE_MAX_RESPONSE_BYTES,
    targetLang
  } = options

  if (signal?.aborted) {
    return { ok: false, canceled: true }
  }

  const controller = new AbortController()
  let timedOut = false
  const onExternalAbort = (): void => controller.abort()
  signal?.addEventListener('abort', onExternalAbort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  let response: Response | null = null
  let bodyConsumed = false
  try {
    response = await fetchImpl(buildEndpoint(targetLang), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json, text/plain;q=0.9'
      },
      body: new URLSearchParams({ q: text }).toString(),
      redirect: 'error',
      signal: controller.signal
    })

    if (response.status >= 300 && response.status < 400) {
      return {
        ok: false,
        canceled: false,
        code: 'blocked',
        reason: `Google Translate redirected the request (HTTP ${response.status}).`
      }
    }
    if (response.status === 429) {
      return {
        ok: false,
        canceled: false,
        code: 'rateLimited',
        reason: 'Google Translate returned HTTP 429 (rate limited).'
      }
    }
    if (response.status === 403 || response.status === 503) {
      return {
        ok: false,
        canceled: false,
        code: 'blocked',
        reason: `Google Translate blocked the request (HTTP ${response.status}).`
      }
    }
    if (isHtmlContentType(response)) {
      return {
        ok: false,
        canceled: false,
        code: 'blocked',
        reason: `Google Translate returned an HTML page (HTTP ${response.status}).`
      }
    }
    if (!response.ok) {
      return {
        ok: false,
        canceled: false,
        code: 'invalidResponse',
        reason: `Google Translate returned HTTP ${response.status}.`
      }
    }

    bodyConsumed = true
    const read = await readResponseTextWithLimit(response, maxResponseBytes)
    if (!read.ok) {
      return { ok: false, canceled: false, code: read.code, reason: read.reason }
    }
    if (
      HTML_BLOCK_PATTERN.test(read.text) ||
      (CAPTCHA_PATTERN.test(read.text) && read.text.includes('<'))
    ) {
      return {
        ok: false,
        canceled: false,
        code: 'blocked',
        reason: 'Google Translate returned a verification or block page.'
      }
    }
    const translated = parseGoogleTranslateJson(read.text)
    if (translated === null) {
      return {
        ok: false,
        canceled: false,
        code: 'invalidResponse',
        reason: 'Google Translate returned an unexpected response format.'
      }
    }
    return { ok: true, text: translated }
  } catch (error) {
    if (signal?.aborted) {
      return { ok: false, canceled: true }
    }
    if (timedOut) {
      return {
        ok: false,
        canceled: false,
        code: 'timedOut',
        reason: `Google Translate timed out after ${timeoutMs}ms.`
      }
    }
    if (isRedirectError(error)) {
      return {
        ok: false,
        canceled: false,
        code: 'blocked',
        reason: 'Google Translate redirected the request.'
      }
    }
    return {
      ok: false,
      canceled: false,
      code: 'networkError',
      reason: errorMessage(error)
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onExternalAbort)
    if (response && !bodyConsumed) {
      void response.body?.cancel().catch(() => undefined)
    }
  }
}
