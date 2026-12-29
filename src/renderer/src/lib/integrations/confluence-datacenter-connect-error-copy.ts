import { translate } from '@/i18n/i18n'
import type { ConfluenceDataCenterFailureCode } from '../../../../shared/confluence-datacenter/types'

const COPY: Record<ConfluenceDataCenterFailureCode, () => string> = {
  invalidInput: () =>
    translate(
      'integrations.confluenceDc.error.invalidInput',
      'Invalid Confluence Data Center credentials.'
    ),
  notConfigured: () =>
    translate(
      'integrations.confluenceDc.error.notConfigured',
      'Confluence Data Center is not configured. Connect it in Settings > Integrations.'
    ),
  baseUrlRequired: () =>
    translate(
      'integrations.confluenceDc.error.baseUrlRequired',
      'Enter a Confluence Data Center server URL.'
    ),
  invalidBaseUrl: () =>
    translate(
      'integrations.confluenceDc.error.invalidBaseUrl',
      'Enter a valid HTTP or HTTPS Confluence server URL.'
    ),
  credentialsInUrl: () =>
    translate(
      'integrations.confluenceDc.error.credentialsInUrl',
      'Do not include a username or password in the server URL.'
    ),
  accessTokenRequired: () =>
    translate(
      'integrations.confluenceDc.error.accessTokenRequired',
      'Enter a personal access token.'
    ),
  usernameAndPasswordRequired: () =>
    translate(
      'integrations.confluenceDc.error.usernameAndPasswordRequired',
      'Enter both a username and a password.'
    ),
  invalidCaFile: () =>
    translate(
      'integrations.confluenceDc.error.invalidCaFile',
      'The specified CA certificate PEM file could not be read or is not a valid PEM certificate.'
    ),
  rejected: () =>
    translate(
      'integrations.confluenceDc.error.rejected',
      'Confluence Data Center rejected these credentials. Check your token or password and try again.'
    ),
  ssoRedirect: () =>
    translate(
      'integrations.confluenceDc.error.ssoRedirect',
      'Confluence Data Center redirected to a sign-in page instead of returning JSON. Check SSO or token authentication settings.'
    ),
  forbidden: () =>
    translate(
      'integrations.confluenceDc.error.forbidden',
      'You do not have permission to access this Confluence space or page.'
    ),
  notFound: () =>
    translate(
      'integrations.confluenceDc.error.notFound',
      'The requested Confluence resource was not found. Check the page ID, space key, or server context path (for example, /confluence).'
    ),
  conflict: () =>
    translate(
      'integrations.confluenceDc.error.conflict',
      'This Confluence page was modified by someone else (HTTP 409 Conflict). Re-read the latest version before retrying.'
    ),
  serverError: () =>
    translate(
      'integrations.confluenceDc.error.serverError',
      'Confluence Data Center returned a server error. Try again later.'
    ),
  untrustedCertificate: () =>
    translate(
      'integrations.confluenceDc.error.untrustedCertificate',
      'Could not verify the server TLS certificate. Install the internal CA certificate in your OS trust store or specify a CA PEM file.'
    ),
  proxyPolicyUnavailable: () =>
    translate(
      'integrations.confluenceDc.error.proxyPolicyUnavailable',
      'The network proxy policy could not be applied. Check app proxy settings and try again.'
    ),
  timeout: () =>
    translate(
      'integrations.confluenceDc.error.timeout',
      'Timed out connecting to Confluence Data Center. Check VPN, network, and proxy settings.'
    ),
  unreachable: () =>
    translate(
      'integrations.confluenceDc.error.unreachable',
      'Could not reach Confluence Data Center. Check your VPN, network connection, or server URL.'
    ),
  crossOriginRedirect: () =>
    translate(
      'integrations.confluenceDc.error.crossOriginRedirect',
      'Blocked a redirect to a different origin or insecure protocol to protect your credentials.'
    ),
  invalidPageId: () =>
    translate(
      'integrations.confluenceDc.error.invalidPageId',
      'Confluence page ID must be a positive integer.'
    ),
  responseTooLarge: () =>
    translate(
      'integrations.confluenceDc.error.responseTooLarge',
      'The Confluence response exceeded the maximum allowed size.'
    ),
  confirmationRequired: () =>
    translate(
      'integrations.confluenceDc.error.confirmationRequired',
      'User confirmation is required before creating or updating a Confluence page.'
    )
}

function isFailureCode(code: unknown): code is ConfluenceDataCenterFailureCode {
  return typeof code === 'string' && Object.hasOwn(COPY, code)
}

export function confluenceDataCenterErrorText(failure: {
  error: string
  errorCode?: unknown
}): string {
  return isFailureCode(failure.errorCode) ? COPY[failure.errorCode]() : failure.error
}
