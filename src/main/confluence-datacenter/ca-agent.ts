import { X509Certificate } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import https from 'node:https'
import { resolve } from 'node:path'

const MAX_CA_FILE_BYTES = 512 * 1024
const PEM_CERT_BLOCK_PATTERN = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g

export type ValidatedCaFile = { ok: true; path: string; pem: string } | { ok: false; error: string }

/**
 * Validate a user-supplied CA PEM file before using it on a scoped TLS agent.
 * Never disables certificate verification.
 */
export async function validateCaPemFile(rawPath: string): Promise<ValidatedCaFile> {
  const trimmed = rawPath.trim()
  if (!trimmed) {
    return { ok: false, error: 'CA file path is empty.' }
  }
  const resolved = resolve(trimmed)
  try {
    const info = await stat(resolved)
    if (!info.isFile() || info.size === 0 || info.size > MAX_CA_FILE_BYTES) {
      return { ok: false, error: 'CA file must be a non-empty PEM file under 512 KB.' }
    }
    const pem = await readFile(resolved, 'utf-8')
    const blocks = pem.match(PEM_CERT_BLOCK_PATTERN)
    if (!blocks || blocks.length === 0) {
      return { ok: false, error: 'CA file does not contain a PEM certificate block.' }
    }
    // Parse at least each block with Node's X509Certificate to reject malformed PEMs.
    for (const block of blocks) {
      new X509Certificate(block)
    }
    return { ok: true, path: resolved, pem }
  } catch {
    return { ok: false, error: 'Could not read or parse the CA certificate PEM file.' }
  }
}

export async function fetchWithScopedCa(
  url: string,
  init: RequestInit,
  caPem: string
): Promise<Response> {
  const target = new URL(url)
  const headers = new Headers(init.headers)
  const headerObj: Record<string, string> = {}
  headers.forEach((value, key) => {
    headerObj[key] = value
  })
  const bodyBuffer =
    typeof init.body === 'string'
      ? Buffer.from(init.body, 'utf-8')
      : init.body instanceof Uint8Array
        ? Buffer.from(init.body)
        : undefined
  if (bodyBuffer && !headers.has('content-length')) {
    headerObj['content-length'] = String(bodyBuffer.byteLength)
  }

  return new Promise<Response>((resolveResponse, rejectResponse) => {
    const agent = new https.Agent({ ca: caPem, rejectUnauthorized: true })
    const req = https.request(
      target,
      {
        method: init.method ?? 'GET',
        headers: headerObj,
        agent,
        signal: init.signal ?? undefined
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => {
          chunks.push(chunk)
        })
        res.on('end', () => {
          const responseHeaders = new Headers()
          for (const [key, value] of Object.entries(res.headers)) {
            if (Array.isArray(value)) {
              for (const item of value) {
                responseHeaders.append(key, item)
              }
            } else if (typeof value === 'string') {
              responseHeaders.set(key, value)
            }
          }
          const status = res.statusCode ?? 500
          const hasNoBody = status === 204 || status === 304 || (status >= 300 && status < 400)
          const body = hasNoBody ? null : Buffer.concat(chunks)
          resolveResponse(
            new Response(body, {
              status,
              statusText: res.statusMessage ?? '',
              headers: responseHeaders
            })
          )
        })
        res.on('error', rejectResponse)
      }
    )
    req.on('error', rejectResponse)
    if (bodyBuffer) {
      req.write(bodyBuffer)
    }
    req.end()
  })
}
