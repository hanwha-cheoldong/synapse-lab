import { MANAGED_ACCOUNT_DISPLAY_NAME_MAX_LENGTH } from '../../shared/agent-accounts/managed-account-display-names'
import type {
  StoredAntigravityAccount,
  VerifiedAntigravityLogin
} from './accounts/native-account-store'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isAccount(value: unknown): value is StoredAntigravityAccount {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    (value.email === null || typeof value.email === 'string') &&
    (value.subject === null || typeof value.subject === 'string') &&
    typeof value.authMethod === 'string' &&
    typeof value.createdAt === 'number' &&
    typeof value.updatedAt === 'number' &&
    typeof value.credentials === 'string'
  )
}

const nullableString = (value: unknown): boolean => value === null || typeof value === 'string'

export function sanitizeStoredDisplayName(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= MANAGED_ACCOUNT_DISPLAY_NAME_MAX_LENGTH
    ? trimmed
    : undefined
}

export function isVerifiedLogin(value: unknown): value is VerifiedAntigravityLogin {
  return (
    isRecord(value) &&
    typeof value.fingerprint === 'string' &&
    (value.createdAt === undefined || typeof value.createdAt === 'string') &&
    nullableString(value.email) &&
    nullableString(value.subject) &&
    typeof value.authMethod === 'string' &&
    nullableString(value.accountId) &&
    (value.oauthGrant === undefined ||
      (typeof value.oauthGrant === 'string' && /^[a-f0-9]{64}$/.test(value.oauthGrant))) &&
    (value.expiresAt === undefined || Number.isFinite(value.expiresAt)) &&
    (value.cannotRefresh === undefined || value.cannotRefresh === true) &&
    (value.expiryRead === undefined || value.expiryRead === true)
  )
}
