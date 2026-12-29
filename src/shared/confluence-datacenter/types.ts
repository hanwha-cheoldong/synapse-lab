import type { SecretAtRestProtection } from '../secure-storage/secret-at-rest-protection'

export type ConfluenceDataCenterCredentialSource = 'environment' | 'stored' | 'none'

export type ConfluenceDataCenterAuthMode = 'token' | 'basic'

export type ConfluenceDataCenterConnectArgs =
  | {
      baseUrl: string
      authMode?: 'token'
      accessToken: string
      caFile?: string | null
    }
  | {
      baseUrl: string
      authMode: 'basic'
      username: string
      password: string
      caFile?: string | null
    }

// Never return credential secrets over IPC/RPC to the renderer or CLI.
export type ConfluenceDataCenterConnectionStatus = {
  configured: boolean
  /** Stored-at-rest status only; environment/none write nothing and use null. */
  credentialProtection: SecretAtRestProtection | null
  source: ConfluenceDataCenterCredentialSource
  baseUrl: string | null
  authMode: ConfluenceDataCenterAuthMode | null
  account: string | null
  username: string | null
  serverVersion: string | null
  isHttp: boolean
  caFileConfigured: boolean
  updatedAt: string | null
  envServer: {
    baseUrl: string
    isHttp: boolean
    caFileConfigured: boolean
  } | null
}

// One English table for Confluence Data Center failures: main builds the wire `error`, renderer translates by code.
export const CONFLUENCE_DC_FAILURE_COPY = {
  invalidInput: 'Invalid Confluence Data Center credentials.',
  notConfigured: 'Confluence Data Center is not configured. Connect it in Settings > Integrations.',
  baseUrlRequired: 'Enter a Confluence Data Center server URL.',
  invalidBaseUrl: 'Enter a valid HTTP or HTTPS Confluence server URL.',
  credentialsInUrl: 'Do not include a username or password in the server URL.',
  accessTokenRequired: 'Enter a personal access token.',
  usernameAndPasswordRequired: 'Enter both a username and a password.',
  invalidCaFile:
    'The specified CA certificate PEM file could not be read or is not a valid PEM certificate.',
  rejected:
    'Confluence Data Center rejected these credentials. Check your token or password and try again.',
  ssoRedirect:
    'Confluence Data Center redirected to a sign-in page instead of returning JSON. Check SSO or token authentication settings.',
  forbidden: 'You do not have permission to access this Confluence space or page.',
  notFound:
    'The requested Confluence resource was not found. Check the page ID, space key, or server context path (for example, /confluence).',
  conflict:
    'This Confluence page was modified by someone else (HTTP 409 Conflict). Re-read the latest version before retrying.',
  serverError: 'Confluence Data Center returned a server error. Try again later.',
  untrustedCertificate:
    'Could not verify the server TLS certificate. Install the internal CA certificate in your OS trust store or specify a CA PEM file.',
  proxyPolicyUnavailable:
    'The network proxy policy could not be applied. Check app proxy settings and try again.',
  timeout:
    'Timed out connecting to Confluence Data Center. Check VPN, network, and proxy settings.',
  unreachable:
    'Could not reach Confluence Data Center. Check your VPN, network connection, or server URL.',
  crossOriginRedirect:
    'Blocked a redirect to a different origin or insecure protocol to protect your credentials.',
  invalidPageId: 'Confluence page ID must be a positive integer.',
  responseTooLarge: 'The Confluence response exceeded the maximum allowed size.',
  confirmationRequired:
    'User confirmation is required before creating or updating a Confluence page.'
} as const

export type ConfluenceDataCenterFailureCode = keyof typeof CONFLUENCE_DC_FAILURE_COPY

export type ConfluenceDataCenterConnectResult =
  | {
      ok: true
      baseUrl: string
      account: string | null
      username: string | null
      serverVersion: string | null
      isHttp: boolean
      caFileConfigured: boolean
    }
  | {
      ok: false
      error: string
      errorCode: ConfluenceDataCenterFailureCode
    }

export type ConfluenceDataCenterTestResult =
  | {
      ok: true
      baseUrl: string
      account: string | null
      username: string | null
      serverVersion: string | null
      isHttp: boolean
    }
  | {
      ok: false
      error: string
      errorCode: ConfluenceDataCenterFailureCode
    }

export function confluenceDataCenterConnectFailure(
  errorCode: ConfluenceDataCenterFailureCode
): Extract<ConfluenceDataCenterConnectResult, { ok: false }> {
  return { ok: false, error: CONFLUENCE_DC_FAILURE_COPY[errorCode], errorCode }
}

export type ConfluenceSpace = {
  id: string | null
  key: string
  name: string
  type: string | null
  status: string | null
  url: string | null
}

export type ConfluenceSpaceListResult =
  | {
      ok: true
      spaces: ConfluenceSpace[]
      start: number
      limit: number
      size: number
      hasMore: boolean
    }
  | {
      ok: false
      error: string
      errorCode: ConfluenceDataCenterFailureCode
    }

export type ConfluencePageSummary = {
  id: string
  title: string
  type: string
  spaceKey: string | null
  spaceName: string | null
  version: number | null
  url: string | null
  excerpt: string | null
}

export type ConfluenceSearchResult =
  | {
      ok: true
      cql: string
      results: ConfluencePageSummary[]
      start: number
      limit: number
      size: number
      totalSize: number | null
      hasMore: boolean
    }
  | {
      ok: false
      error: string
      errorCode: ConfluenceDataCenterFailureCode
    }

export type ConfluencePageAncestor = {
  id: string
  title: string
}

export type ConfluencePage = {
  id: string
  title: string
  type: string
  spaceKey: string | null
  spaceName: string | null
  version: number
  url: string | null
  ancestors: ConfluencePageAncestor[]
  bodyText: string
  bodyTruncated: boolean
  bodyOriginalLength: number
  hasMacros: boolean
  hasTables: boolean
  bodyStorage?: string
}

export type ConfluenceReadResult =
  | { ok: true; page: ConfluencePage }
  | { ok: false; error: string; errorCode: ConfluenceDataCenterFailureCode }

export type ConfluenceWriteConfirmation = {
  action: 'create' | 'update'
  spaceKey: string | null
  title: string
  pageId?: string
  currentVersion?: number
  nextVersion?: number
  summary: string
  lossRiskWarning: string | null
}

export type ConfluenceWriteResult =
  | {
      ok: true
      page: ConfluencePageSummary
      version: number
    }
  | {
      ok: false
      error: string
      errorCode: ConfluenceDataCenterFailureCode
      confirmation?: ConfluenceWriteConfirmation
    }

export type ConfluenceCreatePageArgs = {
  spaceKey: string
  title: string
  body: string
  representation?: 'text' | 'storage'
  parentPageId?: string
  confirm?: boolean
}

export type ConfluenceUpdatePageArgs = {
  pageId: string
  title?: string
  body: string
  representation?: 'text' | 'storage'
  expectedVersion?: number
  minorEdit?: boolean
  confirm?: boolean
}
