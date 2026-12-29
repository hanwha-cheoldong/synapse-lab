import type { ConfluenceDataCenterAuthMode } from '../../shared/confluence-datacenter/types'
import { normalizeConfluenceBaseUrl } from '../../shared/confluence-datacenter/url'

export type ConfluenceDataCenterAuthCredentials =
  | {
      authMode: 'token'
      accessToken: string
    }
  | {
      authMode: 'basic'
      username: string
      password: string
    }

export type ConfluenceDataCenterAuthConfig = ConfluenceDataCenterAuthCredentials & {
  baseUrl: string
  origin: string
  isHttp: boolean
  caFile: string | null
}

function envValue(name: string): string | null {
  const value = process.env[name]?.trim() ?? ''
  return value.length > 0 ? value : null
}

export function getEnvConfluenceAuthConfig(): ConfluenceDataCenterAuthConfig | null {
  const rawBaseUrl =
    envValue('SYNAPSE_LAB_CONFLUENCE_DC_URL') ??
    envValue('SYNAPSE_LAB_CONFLUENCE_DATACENTER_URL') ??
    envValue('ORCA_CONFLUENCE_DC_URL') ??
    envValue('ORCA_CONFLUENCE_DATACENTER_URL')
  if (!rawBaseUrl) {
    return null
  }
  const normalized = normalizeConfluenceBaseUrl(rawBaseUrl)
  if (!normalized.ok) {
    return null
  }
  const caFile =
    envValue('SYNAPSE_LAB_CONFLUENCE_DC_CA_FILE') ?? envValue('ORCA_CONFLUENCE_DC_CA_FILE')
  const accessToken =
    envValue('SYNAPSE_LAB_CONFLUENCE_DC_TOKEN') ??
    envValue('SYNAPSE_LAB_CONFLUENCE_DATACENTER_TOKEN') ??
    envValue('ORCA_CONFLUENCE_DC_TOKEN') ??
    envValue('ORCA_CONFLUENCE_DATACENTER_TOKEN')
  if (accessToken) {
    return {
      baseUrl: normalized.baseUrl,
      origin: normalized.origin,
      isHttp: normalized.isHttp,
      caFile,
      authMode: 'token',
      accessToken
    }
  }
  const username =
    envValue('SYNAPSE_LAB_CONFLUENCE_DC_USERNAME') ??
    envValue('SYNAPSE_LAB_CONFLUENCE_DATACENTER_USERNAME') ??
    envValue('ORCA_CONFLUENCE_DC_USERNAME') ??
    envValue('ORCA_CONFLUENCE_DATACENTER_USERNAME')
  const password =
    envValue('SYNAPSE_LAB_CONFLUENCE_DC_PASSWORD') ??
    envValue('SYNAPSE_LAB_CONFLUENCE_DATACENTER_PASSWORD') ??
    envValue('ORCA_CONFLUENCE_DC_PASSWORD') ??
    envValue('ORCA_CONFLUENCE_DATACENTER_PASSWORD')
  if (username && password) {
    return {
      baseUrl: normalized.baseUrl,
      origin: normalized.origin,
      isHttp: normalized.isHttp,
      caFile,
      authMode: 'basic',
      username,
      password
    }
  }
  return null
}

export function hasUsableConfluenceAuth(
  auth: ConfluenceDataCenterAuthConfig | null | undefined
): boolean {
  if (!auth) {
    return false
  }
  return auth.authMode === 'basic'
    ? auth.username.length > 0 && auth.password.length > 0
    : auth.accessToken.length > 0
}

export function confluenceAuthHeaders(
  auth: ConfluenceDataCenterAuthCredentials | null | undefined
): Record<string, string> {
  if (!auth) {
    return {}
  }
  if (auth.authMode === 'basic') {
    if (!auth.username || !auth.password) {
      return {}
    }
    const encoded = Buffer.from(`${auth.username}:${auth.password}`, 'utf-8').toString('base64')
    return { Authorization: `Basic ${encoded}` }
  }
  if (!auth.accessToken) {
    return {}
  }
  return { Authorization: `Bearer ${auth.accessToken}` }
}

export function normalizeAuthMode(value: unknown): ConfluenceDataCenterAuthMode {
  return value === 'basic' ? 'basic' : 'token'
}
