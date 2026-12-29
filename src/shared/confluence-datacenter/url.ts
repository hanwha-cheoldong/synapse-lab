export type NormalizedConfluenceBaseUrl =
  | {
      ok: true
      baseUrl: string
      origin: string
      isHttp: boolean
    }
  | {
      ok: false
      errorCode: 'baseUrlRequired' | 'invalidBaseUrl' | 'credentialsInUrl'
    }

/**
 * Normalize a Confluence Data Center base URL to `{origin}{contextPath}` without a trailing slash.
 * Rejects embedded credentials (`username:password@host`) and non-http(s) schemes.
 */
export function normalizeConfluenceBaseUrl(rawUrl: string): NormalizedConfluenceBaseUrl {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return { ok: false, errorCode: 'baseUrlRequired' }
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, errorCode: 'invalidBaseUrl' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, errorCode: 'invalidBaseUrl' }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, errorCode: 'credentialsInUrl' }
  }
  const pathname = parsed.pathname
    .replace(/\/+$/, '')
    .replace(/\/rest\/api(?:\/.*)?$/i, '')
    .replace(/\/+$/, '')
  return {
    ok: true,
    baseUrl: `${parsed.origin}${pathname}`,
    origin: parsed.origin,
    isHttp: parsed.protocol === 'http:'
  }
}

export function validateConfluencePageId(rawId: string): string | null {
  const trimmed = rawId.trim()
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null
  }
  const numeric = Number(trimmed)
  if (!Number.isSafeInteger(numeric) || numeric <= 0) {
    return null
  }
  return trimmed
}

/** Escape a user-provided value for safe embedding inside a double-quoted CQL string literal. */
export function escapeCqlString(value: string): string {
  let sanitized = ''
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    sanitized += code < 0x20 || code === 0x7f ? ' ' : value[i]
  }
  return sanitized.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

export type RedirectValidationResult =
  | { ok: true; url: string }
  | { ok: false; errorCode: 'crossOriginRedirect' | 'ssoRedirect' }

const LOGIN_PATH_PATTERN = /\/(login|signin|sso|saml|oauth|auth)\b/i

/**
 * Validate a manual redirect target: must stay on the same origin, never downgrade https -> http,
 * and flag SSO/login redirects as auth failures instead of following them.
 */
export function validateSameOriginRedirect(
  fromUrl: string,
  locationHeader: string
): RedirectValidationResult {
  let source: URL
  let target: URL
  try {
    source = new URL(fromUrl)
    target = new URL(locationHeader, source)
  } catch {
    return { ok: false, errorCode: 'crossOriginRedirect' }
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return { ok: false, errorCode: 'crossOriginRedirect' }
  }
  if (source.protocol === 'https:' && target.protocol === 'http:') {
    return { ok: false, errorCode: 'crossOriginRedirect' }
  }
  if (target.origin !== source.origin) {
    return {
      ok: false,
      errorCode: LOGIN_PATH_PATTERN.test(target.pathname) ? 'ssoRedirect' : 'crossOriginRedirect'
    }
  }
  if (LOGIN_PATH_PATTERN.test(target.pathname)) {
    return { ok: false, errorCode: 'ssoRedirect' }
  }
  return { ok: true, url: target.toString() }
}
