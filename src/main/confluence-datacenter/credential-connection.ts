import {
  confluenceDataCenterConnectFailure,
  type ConfluenceDataCenterConnectArgs,
  type ConfluenceDataCenterConnectionStatus,
  type ConfluenceDataCenterConnectResult,
  type ConfluenceDataCenterTestResult
} from '../../shared/confluence-datacenter/types'
import { normalizeConfluenceBaseUrl } from '../../shared/confluence-datacenter/url'
import { getEnvConfluenceAuthConfig, type ConfluenceDataCenterAuthConfig } from './auth-config'
import { validateCaPemFile } from './ca-agent'
import {
  clearStoredConfluenceCredentials,
  getConfluenceCredentialProtection,
  getStoredConfluenceMetadata,
  hasStoredConfluenceCredential,
  loadStoredConfluenceSecret,
  saveConfluenceCredential
} from './credential-store'
import { verifyConfluenceConnection } from './api'
import { CONFLUENCE_VERIFY_TIMEOUT_MS } from './http-client'

export async function connectConfluenceDataCenter(
  input: ConfluenceDataCenterConnectArgs
): Promise<ConfluenceDataCenterConnectResult> {
  const normalized = normalizeConfluenceBaseUrl(input.baseUrl)
  if (!normalized.ok) {
    return confluenceDataCenterConnectFailure(normalized.errorCode)
  }

  let caFile: string | null = null
  const rawCaFile = input.caFile?.trim() ?? ''
  if (rawCaFile) {
    const validatedCa = await validateCaPemFile(rawCaFile)
    if (!validatedCa.ok) {
      return confluenceDataCenterConnectFailure('invalidCaFile')
    }
    caFile = validatedCa.path
  }

  if (input.authMode === 'basic') {
    const username = input.username.trim()
    const password = input.password
    if (!username || !password) {
      return confluenceDataCenterConnectFailure('usernameAndPasswordRequired')
    }
    const authConfig: ConfluenceDataCenterAuthConfig = {
      baseUrl: normalized.baseUrl,
      origin: normalized.origin,
      isHttp: normalized.isHttp,
      caFile,
      authMode: 'basic',
      username,
      password
    }
    const verification = await verifyConfluenceConnection(authConfig, CONFLUENCE_VERIFY_TIMEOUT_MS)
    if (!verification.ok) {
      return confluenceDataCenterConnectFailure(verification.errorCode)
    }
    const account = verification.account ?? username
    await saveConfluenceCredential({
      baseUrl: normalized.baseUrl,
      authMode: 'basic',
      account,
      username: verification.username ?? username,
      serverVersion: verification.serverVersion,
      caFile,
      password
    })
    return {
      ok: true,
      baseUrl: normalized.baseUrl,
      account,
      username: verification.username ?? username,
      serverVersion: verification.serverVersion,
      isHttp: normalized.isHttp,
      caFileConfigured: Boolean(caFile)
    }
  }

  const accessToken = input.accessToken.trim()
  if (!accessToken) {
    return confluenceDataCenterConnectFailure('accessTokenRequired')
  }
  const authConfig: ConfluenceDataCenterAuthConfig = {
    baseUrl: normalized.baseUrl,
    origin: normalized.origin,
    isHttp: normalized.isHttp,
    caFile,
    authMode: 'token',
    accessToken
  }
  const verification = await verifyConfluenceConnection(authConfig, CONFLUENCE_VERIFY_TIMEOUT_MS)
  if (!verification.ok) {
    return confluenceDataCenterConnectFailure(verification.errorCode)
  }
  await saveConfluenceCredential({
    baseUrl: normalized.baseUrl,
    authMode: 'token',
    account: verification.account,
    username: verification.username,
    serverVersion: verification.serverVersion,
    caFile,
    accessToken
  })
  return {
    ok: true,
    baseUrl: normalized.baseUrl,
    account: verification.account,
    username: verification.username,
    serverVersion: verification.serverVersion,
    isHttp: normalized.isHttp,
    caFileConfigured: Boolean(caFile)
  }
}

export async function disconnectConfluenceDataCenter(): Promise<void> {
  await clearStoredConfluenceCredentials()
}

// Status reads must avoid keychain prompts and never return secret material.
export async function getConfluenceDataCenterConnectionStatus(): Promise<ConfluenceDataCenterConnectionStatus> {
  const env = getEnvConfluenceAuthConfig()
  const metadata = await getStoredConfluenceMetadata()
  const hasStored = hasStoredConfluenceCredential()
  const protection = hasStored ? await getConfluenceCredentialProtection() : null

  if (env) {
    return {
      configured: true,
      credentialProtection: protection,
      source: 'environment',
      baseUrl: env.baseUrl,
      authMode: env.authMode,
      account: metadata?.baseUrl === env.baseUrl ? metadata.account : null,
      username: metadata?.baseUrl === env.baseUrl ? metadata.username : null,
      serverVersion: metadata?.baseUrl === env.baseUrl ? metadata.serverVersion : null,
      isHttp: env.isHttp,
      caFileConfigured: Boolean(env.caFile),
      updatedAt: metadata?.baseUrl === env.baseUrl ? metadata.updatedAt : null,
      envServer: {
        baseUrl: env.baseUrl,
        isHttp: env.isHttp,
        caFileConfigured: Boolean(env.caFile)
      }
    }
  }

  if (hasStored && metadata) {
    return {
      configured: true,
      credentialProtection: protection,
      source: 'stored',
      baseUrl: metadata.baseUrl,
      authMode: metadata.authMode,
      account: metadata.account,
      username: metadata.username,
      serverVersion: metadata.serverVersion,
      isHttp: metadata.isHttp,
      caFileConfigured: Boolean(metadata.caFile),
      updatedAt: metadata.updatedAt,
      envServer: null
    }
  }

  return {
    configured: false,
    credentialProtection: null,
    source: 'none',
    baseUrl: null,
    authMode: null,
    account: null,
    username: null,
    serverVersion: null,
    isHttp: false,
    caFileConfigured: false,
    updatedAt: null,
    envServer: null
  }
}

export async function resolveConfluenceDataCenterAuth(): Promise<ConfluenceDataCenterAuthConfig | null> {
  const env = getEnvConfluenceAuthConfig()
  if (env) {
    return env
  }
  const metadata = await getStoredConfluenceMetadata()
  if (!metadata || !hasStoredConfluenceCredential()) {
    return null
  }
  const normalized = normalizeConfluenceBaseUrl(metadata.baseUrl)
  if (!normalized.ok) {
    return null
  }
  try {
    const secret = await loadStoredConfluenceSecret({ force: true })
    if (!secret) {
      return null
    }
    if (secret.authMode === 'basic') {
      return {
        baseUrl: normalized.baseUrl,
        origin: normalized.origin,
        isHttp: normalized.isHttp,
        caFile: metadata.caFile,
        authMode: 'basic',
        username: secret.username,
        password: secret.password
      }
    }
    return {
      baseUrl: normalized.baseUrl,
      origin: normalized.origin,
      isHttp: normalized.isHttp,
      caFile: metadata.caFile,
      authMode: 'token',
      accessToken: secret.accessToken
    }
  } catch {
    return null
  }
}

export async function testConfluenceDataCenterConnection(): Promise<ConfluenceDataCenterTestResult> {
  const auth = await resolveConfluenceDataCenterAuth()
  if (!auth) {
    return confluenceDataCenterConnectFailure('notConfigured')
  }
  const verification = await verifyConfluenceConnection(auth, CONFLUENCE_VERIFY_TIMEOUT_MS)
  if (!verification.ok) {
    return confluenceDataCenterConnectFailure(verification.errorCode)
  }
  return {
    ok: true,
    baseUrl: auth.baseUrl,
    account: verification.account,
    username: verification.username,
    serverVersion: verification.serverVersion,
    isHttp: auth.isHttp
  }
}
