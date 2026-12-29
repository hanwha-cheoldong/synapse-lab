import {
  CONFLUENCE_DC_FAILURE_COPY,
  type ConfluenceCreatePageArgs,
  type ConfluencePageSummary,
  type ConfluenceUpdatePageArgs,
  type ConfluenceWriteResult
} from '#shared/confluence-datacenter/types'
import { validateConfluencePageId } from '#shared/confluence-datacenter/url'
import {
  detectStorageLossRisk,
  plainTextToStorageFormat
} from '#shared/confluence-datacenter/storage-format'
import type { ConfluenceDataCenterAuthConfig } from './auth-config'
import {
  CONFLUENCE_READ_TIMEOUT_MS,
  CONFLUENCE_WRITE_TIMEOUT_MS,
  ConfluenceHttpError,
  requestConfluenceJson
} from './http-client'
import { asNumber, asString, mapPageSummary, type RawContent } from './api-shared'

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
    const summary: ConfluencePageSummary = mapPageSummary(auth.baseUrl, data)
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
    const summary: ConfluencePageSummary = mapPageSummary(auth.baseUrl, data)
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
