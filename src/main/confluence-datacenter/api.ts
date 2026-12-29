import {
  CONFLUENCE_DC_FAILURE_COPY,
  type ConfluenceCreatePageArgs,
  type ConfluencePageSummary,
  type ConfluenceReadResult,
  type ConfluenceSearchResult,
  type ConfluenceSpace,
  type ConfluenceSpaceListResult,
  type ConfluenceUpdatePageArgs,
  type ConfluenceWriteResult
} from '../../shared/confluence-datacenter/types'
import { escapeCqlString, validateConfluencePageId } from '../../shared/confluence-datacenter/url'
import {
  detectStorageLossRisk,
  plainTextToStorageFormat,
  storageFormatToPlainText
} from '../../shared/confluence-datacenter/storage-format'
import type { ConfluenceDataCenterAuthConfig } from './auth-config'
import {
  CONFLUENCE_READ_TIMEOUT_MS,
  CONFLUENCE_VERIFY_TIMEOUT_MS,
  CONFLUENCE_WRITE_TIMEOUT_MS,
  ConfluenceHttpError,
  requestConfluenceJson
} from './http-client'

type RawUser = {
  type?: unknown
  username?: unknown
  userKey?: unknown
  displayName?: unknown
}

type RawSpace = {
  id?: unknown
  key?: unknown
  name?: unknown
  type?: unknown
  status?: unknown
  _links?: { webui?: unknown }
}

type RawContent = {
  id?: unknown
  type?: unknown
  title?: unknown
  space?: { key?: unknown; name?: unknown }
  version?: { number?: unknown }
  ancestors?: { id?: unknown; title?: unknown }[]
  body?: { storage?: { value?: unknown } }
  excerpt?: unknown
  _links?: { webui?: unknown }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function buildWebUiUrl(baseUrl: string, webui: unknown): string | null {
  const path = asString(webui)
  if (!path) {
    return null
  }
  const normalizedBase = baseUrl.replace(/\/+$/, '')
  return path.startsWith('/') ? `${normalizedBase}${path}` : `${normalizedBase}/${path}`
}

function clampLimit(limit: number | undefined, fallback = 25): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return fallback
  }
  return Math.max(1, Math.min(100, Math.floor(limit)))
}

function clampStart(start: number | undefined): number {
  if (typeof start !== 'number' || !Number.isFinite(start)) {
    return 0
  }
  return Math.max(0, Math.floor(start))
}

function mapPageSummary(baseUrl: string, raw: RawContent): ConfluencePageSummary {
  return {
    id: asString(raw.id) ?? '',
    title: asString(raw.title) ?? '',
    type: asString(raw.type) ?? 'page',
    spaceKey: asString(raw.space?.key),
    spaceName: asString(raw.space?.name),
    version: asNumber(raw.version?.number),
    url: buildWebUiUrl(baseUrl, raw._links?.webui),
    excerpt: asString(raw.excerpt)
  }
}

export type ConfluenceVerifyResult =
  | { ok: true; account: string | null; username: string | null; serverVersion: string | null }
  | { ok: false; errorCode: ConfluenceHttpError['errorCode']; error: string }

export async function verifyConfluenceConnection(
  auth: ConfluenceDataCenterAuthConfig,
  timeoutMs = CONFLUENCE_VERIFY_TIMEOUT_MS
): Promise<ConfluenceVerifyResult> {
  try {
    const { data, headers } = await requestConfluenceJson<RawUser>(auth, '/rest/api/user/current', {
      timeoutMs
    })
    if (!data || typeof data !== 'object') {
      return { ok: false, errorCode: 'ssoRedirect', error: CONFLUENCE_DC_FAILURE_COPY.ssoRedirect }
    }
    const userType = asString(data.type)
    const username = asString(data.username)
    const userKey = asString(data.userKey)
    // Confluence DC can return HTTP 200 for anonymous users when anonymous access is enabled.
    if (userType === 'anonymous' || (!username && !userKey)) {
      return { ok: false, errorCode: 'rejected', error: CONFLUENCE_DC_FAILURE_COPY.rejected }
    }
    const displayName = asString(data.displayName)
    const serverVersion =
      asString(headers.get('x-atlassian-confluence-version')) ??
      asString(headers.get('x-confluence-version'))
    return {
      ok: true,
      account: displayName ?? username ?? userKey,
      username: username ?? userKey,
      serverVersion
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, errorCode: httpError.errorCode, error: httpError.message }
  }
}

export async function listConfluenceSpaces(
  auth: ConfluenceDataCenterAuthConfig,
  params: { limit?: number; start?: number; type?: 'global' | 'personal' } = {}
): Promise<ConfluenceSpaceListResult> {
  const limit = clampLimit(params.limit)
  const start = clampStart(params.start)
  const query = new URLSearchParams({ limit: String(limit), start: String(start) })
  if (params.type) {
    query.set('type', params.type)
  }
  try {
    const { data } = await requestConfluenceJson<{
      results?: RawSpace[]
      size?: unknown
      _links?: { next?: unknown }
    }>(auth, `/rest/api/space?${query.toString()}`, { timeoutMs: CONFLUENCE_READ_TIMEOUT_MS })
    const results = Array.isArray(data?.results) ? data.results : []
    const spaces: ConfluenceSpace[] = results.map((raw) => ({
      id: typeof raw.id === 'number' ? String(raw.id) : asString(raw.id),
      key: asString(raw.key) ?? '',
      name: asString(raw.name) ?? asString(raw.key) ?? '',
      type: asString(raw.type),
      status: asString(raw.status),
      url: buildWebUiUrl(auth.baseUrl, raw._links?.webui)
    }))
    const size = asNumber(data?.size) ?? spaces.length
    return {
      ok: true,
      spaces,
      start,
      limit,
      size,
      hasMore: Boolean(data?._links?.next)
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }
}

export function buildConfluenceCql(params: {
  cql?: string
  query?: string
  spaceKey?: string
}): string {
  const rawCql = params.cql?.trim()
  if (rawCql) {
    return rawCql
  }
  const clauses: string[] = ['type = "page"']
  const spaceKey = params.spaceKey?.trim()
  if (spaceKey) {
    clauses.push(`space = "${escapeCqlString(spaceKey)}"`)
  }
  const query = params.query?.trim()
  if (query) {
    clauses.push(`text ~ "${escapeCqlString(query)}"`)
  }
  return clauses.join(' AND ')
}

export async function searchConfluencePages(
  auth: ConfluenceDataCenterAuthConfig,
  params: { cql?: string; query?: string; spaceKey?: string; limit?: number; start?: number }
): Promise<ConfluenceSearchResult> {
  const cql = buildConfluenceCql(params)
  const limit = clampLimit(params.limit)
  const start = clampStart(params.start)
  const searchParams = new URLSearchParams({
    cql,
    limit: String(limit),
    start: String(start),
    expand: 'space,version'
  })
  try {
    const { data } = await requestConfluenceJson<{
      results?: RawContent[]
      size?: unknown
      totalSize?: unknown
      _links?: { next?: unknown }
    }>(auth, `/rest/api/content/search?${searchParams.toString()}`, {
      timeoutMs: CONFLUENCE_READ_TIMEOUT_MS
    })
    const results = Array.isArray(data?.results)
      ? data.results.map((item) => mapPageSummary(auth.baseUrl, item))
      : []
    const size = asNumber(data?.size) ?? results.length
    const totalSize = asNumber(data?.totalSize)
    return {
      ok: true,
      cql,
      results,
      start,
      limit,
      size,
      totalSize,
      hasMore: Boolean(data?._links?.next)
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }
}

export async function readConfluencePage(
  auth: ConfluenceDataCenterAuthConfig,
  params: { pageId: string; maxChars?: number; includeStorage?: boolean }
): Promise<ConfluenceReadResult> {
  const pageId = validateConfluencePageId(params.pageId)
  if (!pageId) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.invalidPageId,
      errorCode: 'invalidPageId'
    }
  }
  try {
    const { data } = await requestConfluenceJson<RawContent>(
      auth,
      `/rest/api/content/${encodeURIComponent(pageId)}?expand=body.storage,version,space,ancestors`,
      { timeoutMs: CONFLUENCE_READ_TIMEOUT_MS }
    )
    const storageValue =
      typeof data?.body?.storage?.value === 'string' ? data.body.storage.value : ''
    const extracted = storageFormatToPlainText(storageValue, params.maxChars)
    const ancestors = Array.isArray(data?.ancestors)
      ? data.ancestors
          .map((item) => ({ id: asString(item?.id) ?? '', title: asString(item?.title) ?? '' }))
          .filter((item) => item.id.length > 0)
      : []
    return {
      ok: true,
      page: {
        id: asString(data?.id) ?? pageId,
        title: asString(data?.title) ?? '',
        type: asString(data?.type) ?? 'page',
        spaceKey: asString(data?.space?.key),
        spaceName: asString(data?.space?.name),
        version: asNumber(data?.version?.number) ?? 1,
        url: buildWebUiUrl(auth.baseUrl, data?._links?.webui),
        ancestors,
        bodyText: extracted.text,
        bodyTruncated: extracted.truncated,
        bodyOriginalLength: extracted.originalLength,
        hasMacros: extracted.hasMacros,
        hasTables: extracted.hasTables,
        ...(params.includeStorage ? { bodyStorage: storageValue } : {})
      }
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }
}

export async function createConfluencePage(
  auth: ConfluenceDataCenterAuthConfig,
  args: ConfluenceCreatePageArgs
): Promise<ConfluenceWriteResult> {
  const spaceKey = args.spaceKey.trim()
  const title = args.title.trim()
  const storageValue =
    args.representation === 'storage' ? args.body : plainTextToStorageFormat(args.body)

  if (args.parentPageId && !validateConfluencePageId(args.parentPageId)) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.invalidPageId,
      errorCode: 'invalidPageId'
    }
  }

  // Owner policy: bot/CLI writes require explicit confirmation before sending POST.
  if (args.confirm !== true) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.confirmationRequired,
      errorCode: 'confirmationRequired',
      confirmation: {
        action: 'create',
        spaceKey,
        title,
        summary: `Create page "${title}" in space "${spaceKey}" (${storageValue.length} bytes).`,
        lossRiskWarning: null
      }
    }
  }

  const payload: Record<string, unknown> = {
    type: 'page',
    title,
    space: { key: spaceKey },
    body: {
      storage: {
        value: storageValue,
        representation: 'storage'
      }
    }
  }
  if (args.parentPageId) {
    payload.ancestors = [{ id: validateConfluencePageId(args.parentPageId) }]
  }

  try {
    const { data } = await requestConfluenceJson<RawContent>(auth, '/rest/api/content', {
      method: 'POST',
      body: payload,
      timeoutMs: CONFLUENCE_WRITE_TIMEOUT_MS
    })
    const summary = mapPageSummary(auth.baseUrl, data)
    return {
      ok: true,
      page: summary,
      version: summary.version ?? 1
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }
}

export async function updateConfluencePage(
  auth: ConfluenceDataCenterAuthConfig,
  args: ConfluenceUpdatePageArgs
): Promise<ConfluenceWriteResult> {
  const pageId = validateConfluencePageId(args.pageId)
  if (!pageId) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.invalidPageId,
      errorCode: 'invalidPageId'
    }
  }

  let current: RawContent
  try {
    const response = await requestConfluenceJson<RawContent>(
      auth,
      `/rest/api/content/${encodeURIComponent(pageId)}?expand=body.storage,version,space`,
      { timeoutMs: CONFLUENCE_READ_TIMEOUT_MS }
    )
    current = response.data
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }

  const currentVersion = asNumber(current?.version?.number) ?? 1
  const nextVersion = currentVersion + 1
  const currentTitle = asString(current?.title) ?? ''
  const nextTitle = args.title?.trim() || currentTitle
  const spaceKey = asString(current?.space?.key)
  const existingStorage =
    typeof current?.body?.storage?.value === 'string' ? current.body.storage.value : ''
  const nextStorage =
    args.representation === 'storage' ? args.body : plainTextToStorageFormat(args.body)
  const lossRisk =
    args.representation === 'storage' ? { warning: null } : detectStorageLossRisk(existingStorage)

  if (args.expectedVersion !== undefined && args.expectedVersion !== currentVersion) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.conflict,
      errorCode: 'conflict'
    }
  }

  // Owner policy: bot/CLI writes require explicit confirmation before sending PUT.
  if (args.confirm !== true) {
    return {
      ok: false,
      error: CONFLUENCE_DC_FAILURE_COPY.confirmationRequired,
      errorCode: 'confirmationRequired',
      confirmation: {
        action: 'update',
        pageId,
        spaceKey,
        title: nextTitle,
        currentVersion,
        nextVersion,
        summary: `Update page #${pageId} "${nextTitle}" (v${currentVersion} -> v${nextVersion}, ${nextStorage.length} bytes).`,
        lossRiskWarning: lossRisk.warning
      }
    }
  }

  const payload = {
    id: pageId,
    type: 'page',
    title: nextTitle,
    version: {
      number: nextVersion,
      ...(args.minorEdit ? { minorEdit: true } : {})
    },
    body: {
      storage: {
        value: nextStorage,
        representation: 'storage'
      }
    }
  }

  try {
    const { data } = await requestConfluenceJson<RawContent>(
      auth,
      `/rest/api/content/${encodeURIComponent(pageId)}`,
      {
        method: 'PUT',
        body: payload,
        timeoutMs: CONFLUENCE_WRITE_TIMEOUT_MS
      }
    )
    const summary = mapPageSummary(auth.baseUrl, data)
    return {
      ok: true,
      page: summary,
      version: summary.version ?? nextVersion
    }
  } catch (error) {
    const httpError =
      error instanceof ConfluenceHttpError ? error : new ConfluenceHttpError('unreachable')
    return { ok: false, error: httpError.message, errorCode: httpError.errorCode }
  }
}
