import { mkdir, readFile, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  CredentialDecryptionError,
  credentialFileHasContent,
  readStoredCredentialToken,
  writeCredentialFileAtomic,
  writeEncryptedCredential
} from '../credentials/integration-credential-file'
import { readCredentialFileProtection } from '../credentials/credential-file-protection'
import type { ConfluenceDataCenterAuthMode } from '../../shared/confluence-datacenter/types'
import { normalizeConfluenceBaseUrl } from '../../shared/confluence-datacenter/url'
import type { SecretAtRestProtection } from '../../shared/secure-storage/secret-at-rest-protection'
import { normalizeAuthMode } from './auth-config'

// Plaintext display metadata lets status reads avoid keychain prompts.
export type ConfluenceDataCenterStoredMetadata = {
  version: 1
  baseUrl: string
  authMode: ConfluenceDataCenterAuthMode
  account: string | null
  username: string | null
  serverVersion: string | null
  isHttp: boolean
  caFile: string | null
  updatedAt: string
}

export type ConfluenceDataCenterStoredSecret =
  | {
      authMode: 'token'
      accessToken: string
    }
  | {
      authMode: 'basic'
      username: string
      password: string
    }

export type ConfluenceDataCenterCredentialSaveInput =
  | {
      baseUrl: string
      authMode: 'token'
      account: string | null
      username: string | null
      serverVersion: string | null
      caFile: string | null
      accessToken: string
    }
  | {
      baseUrl: string
      authMode: 'basic'
      account: string | null
      username: string
      serverVersion: string | null
      caFile: string | null
      password: string
    }

let cachedMetadata: ConfluenceDataCenterStoredMetadata | null = null
let cachedHomeDir: string | null = null
let metadataLoadedFromDisk = false
let secretFilePresent = false
let cachedSecret: ConfluenceDataCenterStoredSecret | null = null

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function syncHomeDirCache(): void {
  const currentHome = homedir()
  if (cachedHomeDir !== currentHome) {
    cachedHomeDir = currentHome
    cachedMetadata = null
    metadataLoadedFromDisk = false
    secretFilePresent = false
    cachedSecret = null
  }
}

export function getConfluenceMetadataPath(): string {
  return join(getOrcaDir(), 'confluence-dc-credentials.json')
}

export function getConfluenceSecretPath(): string {
  return join(getOrcaDir(), 'confluence-dc-credentials.enc')
}

async function ensureOrcaDir(): Promise<void> {
  await mkdir(getOrcaDir(), { recursive: true })
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

async function readMetadataFromDisk(): Promise<ConfluenceDataCenterStoredMetadata | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(getConfluenceMetadataPath(), 'utf-8'))
    if (!parsed || typeof parsed !== 'object') {
      return null
    }
    const record = parsed as Record<string, unknown>
    const rawUrl = asOptionalString(record.baseUrl)
    const normalized = rawUrl ? normalizeConfluenceBaseUrl(rawUrl) : null
    if (!normalized || !normalized.ok) {
      return null
    }
    return {
      version: 1,
      baseUrl: normalized.baseUrl,
      authMode: normalizeAuthMode(record.authMode),
      account: asOptionalString(record.account),
      username: asOptionalString(record.username),
      serverVersion: asOptionalString(record.serverVersion),
      isHttp: normalized.isHttp,
      caFile: asOptionalString(record.caFile),
      updatedAt: asOptionalString(record.updatedAt) ?? ''
    }
  } catch {
    return null
  }
}

export function invalidateConfluenceCredentialCache(): void {
  cachedMetadata = null
  metadataLoadedFromDisk = false
  secretFilePresent = false
  cachedSecret = null
}

export async function getStoredConfluenceMetadata(): Promise<ConfluenceDataCenterStoredMetadata | null> {
  syncHomeDirCache()
  if (!metadataLoadedFromDisk) {
    cachedMetadata = await readMetadataFromDisk()
    secretFilePresent = await credentialFileHasContent(getConfluenceSecretPath())
    metadataLoadedFromDisk = true
  }
  return cachedMetadata
}

export function hasStoredConfluenceCredential(): boolean {
  syncHomeDirCache()
  return Boolean(cachedMetadata && secretFilePresent)
}

export async function getConfluenceCredentialProtection(): Promise<SecretAtRestProtection | null> {
  syncHomeDirCache()
  return readCredentialFileProtection(getConfluenceSecretPath())
}

function parseStoredSecret(value: unknown): ConfluenceDataCenterStoredSecret | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const record = value as Record<string, unknown>
  if (
    record.authMode === 'basic' &&
    typeof record.username === 'string' &&
    record.username.trim().length > 0 &&
    typeof record.password === 'string' &&
    record.password.length > 0
  ) {
    return { authMode: 'basic', username: record.username, password: record.password }
  }
  if (typeof record.accessToken === 'string' && record.accessToken.trim().length > 0) {
    return { authMode: 'token', accessToken: record.accessToken }
  }
  return null
}

export async function loadStoredConfluenceSecret(options?: {
  force?: boolean
}): Promise<ConfluenceDataCenterStoredSecret | null> {
  syncHomeDirCache()
  if (cachedSecret && !options?.force) {
    return cachedSecret
  }
  const secretPath = getConfluenceSecretPath()
  secretFilePresent = await credentialFileHasContent(secretPath)
  if (!secretFilePresent) {
    cachedSecret = null
    return null
  }
  try {
    const raw = await readStoredCredentialToken(
      'Confluence Data Center',
      await readFile(secretPath)
    )
    if (!raw) {
      cachedSecret = null
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    const secret = parseStoredSecret(parsed)
    cachedSecret = secret
    return cachedSecret
  } catch (error) {
    if (error instanceof CredentialDecryptionError) {
      cachedSecret = null
      throw error
    }
    cachedSecret = null
    return null
  }
}

export async function saveConfluenceCredential(
  input: ConfluenceDataCenterCredentialSaveInput
): Promise<void> {
  syncHomeDirCache()
  const normalized = normalizeConfluenceBaseUrl(input.baseUrl)
  if (!normalized.ok) {
    throw new Error('Invalid Confluence Data Center baseUrl')
  }
  await ensureOrcaDir()
  const secret: ConfluenceDataCenterStoredSecret =
    input.authMode === 'basic'
      ? { authMode: 'basic', username: input.username, password: input.password }
      : { authMode: 'token', accessToken: input.accessToken }
  await writeEncryptedCredential(
    'Confluence Data Center',
    getConfluenceSecretPath(),
    JSON.stringify(secret)
  )
  const metadata: ConfluenceDataCenterStoredMetadata = {
    version: 1,
    baseUrl: normalized.baseUrl,
    authMode: input.authMode,
    account: input.account,
    username: input.username,
    serverVersion: input.serverVersion,
    isHttp: normalized.isHttp,
    caFile: input.caFile,
    updatedAt: new Date().toISOString()
  }
  await writeCredentialFileAtomic(
    getConfluenceMetadataPath(),
    Buffer.from(JSON.stringify(metadata, null, 2), 'utf-8')
  )
  cachedMetadata = metadata
  metadataLoadedFromDisk = true
  secretFilePresent = true
  cachedSecret = secret
}

export async function clearStoredConfluenceCredentials(): Promise<void> {
  syncHomeDirCache()
  for (const path of [getConfluenceMetadataPath(), getConfluenceSecretPath()]) {
    try {
      await unlink(path)
    } catch {}
  }
  invalidateConfluenceCredentialCache()
  metadataLoadedFromDisk = true
}
