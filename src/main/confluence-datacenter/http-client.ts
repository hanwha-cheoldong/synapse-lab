import { ensureElectronProxyFromEnvironment } from '../network/proxy-settings'
import { getMainHttpClient } from '../network/http-client'
import { connectionFailure } from '../network/connection-failure'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import {
  FetchResponseBodyTooLargeError,
  readFetchResponseJsonWithinLimit,
  readFetchResponseTextWithinLimit
} from '../../shared/network/fetch-response-body'
import {
  CONFLUENCE_DC_FAILURE_COPY,
  type ConfluenceDataCenterFailureCode
} from '../../shared/confluence-datacenter/types'
import { validateSameOriginRedirect } from '../../shared/confluence-datacenter/url'
import { confluenceAuthHeaders, type ConfluenceDataCenterAuthConfig } from './auth-config'
import { fetchWithScopedCa, validateCaPemFile } from './ca-agent'

// Electron's Chrome UA triggers Atlassian XSRF rejection on token-authenticated writes.
export const CONFLUENCE_API_USER_AGENT = 'Orca'

export const CONFLUENCE_VERIFY_TIMEOUT_MS = 6_000
export const CONFLUENCE_READ_TIMEOUT_MS = 15_000
export const CONFLUENCE_WRITE_TIMEOUT_MS = 20_000
const MAX_REDIRECT_HOPS = 3
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024

export class ConfluenceHttpError extends Error {
  constructor(
    readonly errorCode: ConfluenceDataCenterFailureCode,
    readonly httpStatus: number | null = null
  ) {
    super(CONFLUENCE_DC_FAILURE_COPY[errorCode])
    this.name = 'ConfluenceHttpError'
  }
}

function classifyNetworkError(error: unknown): ConfluenceHttpError {
  if (error instanceof ConfluenceHttpError) {
    return error
  }
  if (error instanceof FetchResponseBodyTooLargeError) {
    return new ConfluenceHttpError('responseTooLarge')
  }
  if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
    return new ConfluenceHttpError('timeout')
  }
  const failure = connectionFailure(error)
  if (failure?.reason === 'tls_untrusted') {
    return new ConfluenceHttpError('untrustedCertificate')
  }
  if (failure?.reason === 'connect_timeout') {
    return new ConfluenceHttpError('timeout')
  }
  if (failure?.reason === 'proxy_policy_unavailable') {
    return new ConfluenceHttpError('proxyPolicyUnavailable')
  }
  return new ConfluenceHttpError('unreachable')
}

function mapHttpStatusToErrorCode(status: number): ConfluenceDataCenterFailureCode {
  if (status === 401) {
    return 'rejected'
  }
  if (status === 403) {
    return 'forbidden'
  }
  if (status === 404) {
    return 'notFound'
  }
  if (status === 409) {
    return 'conflict'
  }
  if (status >= 500) {
    return 'serverError'
  }
  return 'unreachable'
}

function looksLikeHtml(contentType: string, bodyText: string): boolean {
  if (contentType.toLowerCase().includes('text/html')) {
    return true
  }
  const trimmed = bodyText.trimStart().slice(0, 32).toLowerCase()
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html')
}

async function dispatchOnce(
  url: string,
  init: RequestInit,
  caPem: string | null
): Promise<Response> {
  if (caPem && new URL(url).protocol === 'https:') {
    return fetchWithScopedCa(url, init, caPem)
  }
  const httpClient = getMainHttpClient()
  const proxySession = httpClient.proxySession()
  if (proxySession) {
    await ensureElectronProxyFromEnvironment({ proxySession, probeUrl: url }).catch(() => undefined)
  }
  return httpClient.fetch(url, init)
}

export async function requestConfluenceJson<T>(
  auth: ConfluenceDataCenterAuthConfig,
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT'
    body?: unknown
    timeoutMs?: number
    maxBytes?: number
  } = {}
): Promise<{ data: T; headers: Headers }> {
  let caPem: string | null = null
  if (auth.caFile) {
    const validated = await validateCaPemFile(auth.caFile)
    if (!validated.ok) {
      throw new ConfluenceHttpError('invalidCaFile')
    }
    caPem = validated.pem
  }

  const normalizedBase = auth.baseUrl.replace(/\/+$/, '')
  let currentUrl = `${normalizedBase}${path.startsWith('/') ? path : `/${path}`}`
  const method = options.method ?? 'GET'
  const timeoutMs =
    options.timeoutMs ??
    (method === 'GET' ? CONFLUENCE_READ_TIMEOUT_MS : CONFLUENCE_WRITE_TIMEOUT_MS)
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': CONFLUENCE_API_USER_AGENT,
    ...confluenceAuthHeaders(auth)
  }
  const serializedBody = options.body !== undefined ? JSON.stringify(options.body) : undefined
  if (serializedBody !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    let response: Response
    try {
      response = await dispatchOnce(
        currentUrl,
        {
          method,
          headers,
          body: serializedBody,
          redirect: 'manual',
          signal: AbortSignal.timeout(timeoutMs)
        },
        caPem
      )
    } catch (error) {
      throw classifyNetworkError(error)
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      await cancelUnreadResponseBody(response)
      if (!location || hop === MAX_REDIRECT_HOPS) {
        throw new ConfluenceHttpError('crossOriginRedirect', response.status)
      }
      const checked = validateSameOriginRedirect(currentUrl, location)
      if (!checked.ok) {
        throw new ConfluenceHttpError(checked.errorCode, response.status)
      }
      currentUrl = checked.url
      continue
    }

    if (!response.ok) {
      const contentType = response.headers.get('content-type') ?? ''
      await cancelUnreadResponseBody(response)
      if (response.status === 401 && contentType.toLowerCase().includes('text/html')) {
        throw new ConfluenceHttpError('ssoRedirect', 401)
      }
      throw new ConfluenceHttpError(mapHttpStatusToErrorCode(response.status), response.status)
    }

    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.toLowerCase().includes('text/html')) {
      await cancelUnreadResponseBody(response)
      throw new ConfluenceHttpError('ssoRedirect', response.status)
    }

    const maxBytes = options.maxBytes ?? MAX_RESPONSE_BYTES
    try {
      const data = await readFetchResponseJsonWithinLimit<T>(response, maxBytes)
      return { data, headers: response.headers }
    } catch (error) {
      if (error instanceof FetchResponseBodyTooLargeError) {
        throw new ConfluenceHttpError('responseTooLarge', response.status)
      }
      if (error instanceof SyntaxError) {
        throw new ConfluenceHttpError('ssoRedirect', response.status)
      }
      throw classifyNetworkError(error)
    }
  }

  throw new ConfluenceHttpError('crossOriginRedirect')
}

export async function readConfluenceTextErrorSafe(response: Response): Promise<boolean> {
  try {
    const contentType = response.headers.get('content-type') ?? ''
    const snippet = await readFetchResponseTextWithinLimit(response, 1024)
    return looksLikeHtml(contentType, snippet)
  } catch {
    return false
  }
}
