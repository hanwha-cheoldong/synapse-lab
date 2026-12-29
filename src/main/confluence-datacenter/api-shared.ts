import type { ConfluencePageSummary } from '#shared/confluence-datacenter/types'

export type RawContent = {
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

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function buildWebUiUrl(baseUrl: string, webui: unknown): string | null {
  const path = asString(webui)
  if (!path) {
    return null
  }
  const normalizedBase = baseUrl.replace(/\/+$/, '')
  return path.startsWith('/') ? `${normalizedBase}${path}` : `${normalizedBase}/${path}`
}

export function clampLimit(limit: number | undefined, fallback = 25): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return fallback
  }
  return Math.max(1, Math.min(100, Math.floor(limit)))
}

export function clampStart(start: number | undefined): number {
  if (typeof start !== 'number' || !Number.isFinite(start)) {
    return 0
  }
  return Math.max(0, Math.floor(start))
}

export function mapPageSummary(baseUrl: string, raw: RawContent): ConfluencePageSummary {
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
