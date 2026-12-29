import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  escapeCqlString,
  normalizeConfluenceBaseUrl,
  validateConfluencePageId
} from '../../shared/confluence-datacenter/url'
import {
  buildConfluenceCql,
  createConfluencePage,
  listConfluenceSpaces,
  readConfluencePage,
  searchConfluencePages,
  updateConfluencePage,
  verifyConfluenceConnection
} from './api'
import { requestConfluenceJson } from './http-client'
import { validateCaPemFile } from './ca-agent'
import {
  clearStoredConfluenceCredentials,
  getConfluenceSecretPath,
  loadStoredConfluenceSecret,
  saveConfluenceCredential
} from './credential-store'
import {
  connectConfluenceDataCenter,
  getConfluenceDataCenterConnectionStatus
} from './credential-connection'
import { _resetSecretStoreForTests, setSecretStore } from '../../shared/secure-storage/secret-store'

type RecordedRequest = {
  method: string
  url: string
  authorization: string | undefined
  userAgent: string | undefined
  body: string
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
  })
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers?: Record<string, string>
): void {
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(JSON.stringify(body))
}

describe('Confluence Data Center URL and security helpers', () => {
  it('preserves context path and rejects embedded credentials', () => {
    expect(normalizeConfluenceBaseUrl('https://wiki.internal.corp/confluence/rest/api/')).toEqual({
      ok: true,
      baseUrl: 'https://wiki.internal.corp/confluence',
      origin: 'https://wiki.internal.corp',
      isHttp: false
    })
    expect(normalizeConfluenceBaseUrl('http://wiki.internal.corp/confluence')).toEqual({
      ok: true,
      baseUrl: 'http://wiki.internal.corp/confluence',
      origin: 'http://wiki.internal.corp',
      isHttp: true
    })
    expect(
      normalizeConfluenceBaseUrl('https://alice:secret@wiki.internal.corp/confluence')
    ).toEqual({
      ok: false,
      errorCode: 'credentialsInUrl'
    })
    expect(normalizeConfluenceBaseUrl('ftp://wiki.internal.corp')).toEqual({
      ok: false,
      errorCode: 'invalidBaseUrl'
    })
  })

  it('validates numeric page IDs and escapes CQL strings', () => {
    expect(validateConfluencePageId('12345')).toBe('12345')
    expect(validateConfluencePageId('0')).toBeNull()
    expect(validateConfluencePageId('../admin')).toBeNull()
    expect(escapeCqlString('hello "world" \\ test\n')).toBe('hello \\"world\\" \\\\ test ')
    expect(buildConfluenceCql({ spaceKey: 'ENG', query: 'a"b' })).toBe(
      'type = "page" AND space = "ENG" AND text ~ "a\\"b"'
    )
  })

  it('rejects missing and non-PEM caFile paths', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'confluence-ca-test-'))
    try {
      const badPem = join(dir, 'not-a-cert.pem')
      await writeFile(badPem, 'not a certificate', 'utf-8')
      expect((await validateCaPemFile(join(dir, 'missing.pem'))).ok).toBe(false)
      expect((await validateCaPemFile(badPem)).ok).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('Confluence Data Center REST v1 contract & write gate', () => {
  let server: ReturnType<typeof createServer>
  let otherOriginServer: ReturnType<typeof createServer>
  let baseUrl = ''
  let otherOriginUrl = ''
  let recorded: RecordedRequest[] = []
  let otherOriginRecorded: RecordedRequest[] = []
  let mode: 'normal' | 'anonymous' | 'sso-html' | 'redirect-cross-origin' | 'conflict' | 'large' =
    'normal'

  beforeAll(async () => {
    otherOriginServer = createServer(async (req, res) => {
      otherOriginRecorded.push({
        method: req.method ?? 'GET',
        url: req.url ?? '/',
        authorization: req.headers.authorization,
        userAgent: req.headers['user-agent'],
        body: await readBody(req)
      })
      sendJson(res, 200, { leaked: true })
    })
    await new Promise<void>((resolve) => otherOriginServer.listen(0, '127.0.0.1', resolve))
    const otherAddr = otherOriginServer.address()
    if (!otherAddr || typeof otherAddr === 'string') {
      throw new Error('Failed to bind other origin server')
    }
    otherOriginUrl = `http://127.0.0.1:${otherAddr.port}`

    server = createServer(async (req, res) => {
      const body = await readBody(req)
      const url = req.url ?? '/'
      recorded.push({
        method: req.method ?? 'GET',
        url,
        authorization: req.headers.authorization,
        userAgent: req.headers['user-agent'],
        body
      })

      if (mode === 'redirect-cross-origin') {
        res.writeHead(302, { location: `${otherOriginUrl}/steal` })
        res.end()
        return
      }
      if (mode === 'sso-html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        res.end('<!doctype html><html><body>Login</body></html>')
        return
      }
      if (url === '/confluence/rest/api/user/current') {
        if (mode === 'anonymous') {
          sendJson(res, 200, { type: 'anonymous', displayName: 'Anonymous' })
          return
        }
        sendJson(
          res,
          200,
          { type: 'known', username: 'kim', displayName: 'Kim Dev' },
          { 'x-atlassian-confluence-version': '8.5.23' }
        )
        return
      }
      if (url.startsWith('/confluence/rest/api/space')) {
        sendJson(res, 200, {
          results: [
            {
              id: 1,
              key: 'ENG',
              name: 'Engineering',
              type: 'global',
              status: 'current',
              _links: { webui: '/display/ENG' }
            }
          ],
          size: 1,
          _links: {}
        })
        return
      }
      if (url.startsWith('/confluence/rest/api/content/search')) {
        sendJson(res, 200, {
          results: [],
          size: 0,
          totalSize: 0,
          _links: {}
        })
        return
      }
      if (url.startsWith('/confluence/rest/api/content/101') && req.method === 'GET') {
        if (mode === 'large') {
          sendJson(res, 200, {
            id: '101',
            title: 'Big',
            body: { storage: { value: 'x'.repeat(2048) } }
          })
          return
        }
        sendJson(res, 200, {
          id: '101',
          type: 'page',
          title: 'Runbook',
          space: { key: 'ENG', name: 'Engineering' },
          version: { number: 3 },
          ancestors: [{ id: '10', title: 'Docs' }],
          body: {
            storage: {
              value:
                '<p>Hello &amp; welcome</p><script>alert(1)</script><ac:structured-macro ac:name="info"><ac:rich-text-body>note</ac:rich-text-body></ac:structured-macro><table><tr><td>A</td></tr></table>'
            }
          },
          _links: { webui: '/pages/viewpage.action?pageId=101' }
        })
        return
      }
      if (url === '/confluence/rest/api/content' && req.method === 'POST') {
        const parsed: unknown = JSON.parse(body)
        const title =
          parsed &&
          typeof parsed === 'object' &&
          'title' in parsed &&
          typeof parsed.title === 'string'
            ? parsed.title
            : ''
        const spaceKey =
          parsed &&
          typeof parsed === 'object' &&
          'space' in parsed &&
          parsed.space &&
          typeof parsed.space === 'object' &&
          'key' in parsed.space &&
          typeof parsed.space.key === 'string'
            ? parsed.space.key
            : ''
        sendJson(res, 200, {
          id: '202',
          type: 'page',
          title,
          space: { key: spaceKey },
          version: { number: 1 },
          _links: { webui: '/pages/viewpage.action?pageId=202' }
        })
        return
      }
      if (url === '/confluence/rest/api/content/101' && req.method === 'PUT') {
        if (mode === 'conflict') {
          sendJson(res, 409, { message: 'Version mismatch' })
          return
        }
        const parsed: unknown = JSON.parse(body)
        const title =
          parsed &&
          typeof parsed === 'object' &&
          'title' in parsed &&
          typeof parsed.title === 'string'
            ? parsed.title
            : ''
        const versionNumber =
          parsed &&
          typeof parsed === 'object' &&
          'version' in parsed &&
          parsed.version &&
          typeof parsed.version === 'object' &&
          'number' in parsed.version &&
          typeof parsed.version.number === 'number'
            ? parsed.version.number
            : 1
        sendJson(res, 200, {
          id: '101',
          type: 'page',
          title,
          space: { key: 'ENG' },
          version: { number: versionNumber }
        })
        return
      }
      sendJson(res, 404, { message: 'Not found' })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const addr = server.address()
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind mock server')
    }
    baseUrl = `http://127.0.0.1:${addr.port}/confluence`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await new Promise<void>((resolve) => otherOriginServer.close(() => resolve()))
  })

  beforeEach(() => {
    recorded = []
    otherOriginRecorded = []
    mode = 'normal'
  })

  const makeAuth = () => ({
    baseUrl,
    origin: new URL(baseUrl).origin,
    isHttp: true,
    caFile: null,
    authMode: 'token' as const,
    accessToken: 'super-secret-pat-value'
  })

  it('verifies user/current, rejects anonymous 200 and SSO HTML, and sends Orca User-Agent', async () => {
    const auth = makeAuth()
    const ok = await verifyConfluenceConnection(auth)
    expect(ok).toEqual({
      ok: true,
      account: 'Kim Dev',
      username: 'kim',
      serverVersion: '8.5.23'
    })
    expect(recorded[0]?.userAgent).toBe('Orca')
    expect(recorded[0]?.authorization).toBe('Bearer super-secret-pat-value')

    mode = 'anonymous'
    const anon = await verifyConfluenceConnection(auth)
    expect(anon.ok).toBe(false)
    if (!anon.ok) {
      expect(anon.errorCode).toBe('rejected')
      expect(anon.error).not.toContain('super-secret-pat-value')
    }

    mode = 'sso-html'
    const sso = await verifyConfluenceConnection(auth)
    expect(sso.ok).toBe(false)
    if (!sso.ok) {
      expect(sso.errorCode).toBe('ssoRedirect')
    }
  })

  it('blocks cross-origin 302 redirects without leaking Authorization header', async () => {
    mode = 'redirect-cross-origin'
    await expect(requestConfluenceJson(makeAuth(), '/rest/api/user/current')).rejects.toMatchObject(
      {
        errorCode: 'crossOriginRedirect'
      }
    )
    expect(otherOriginRecorded).toHaveLength(0)
  })

  it('lists spaces, searches with escaped CQL (empty OK), and reads page safely with size limit', async () => {
    const auth = makeAuth()
    const spaces = await listConfluenceSpaces(auth, { limit: 10 })
    expect(spaces.ok).toBe(true)
    if (spaces.ok) {
      expect(spaces.spaces[0]?.key).toBe('ENG')
    }

    const search = await searchConfluencePages(auth, { spaceKey: 'ENG', query: 'a"b' })
    expect(search.ok).toBe(true)
    if (search.ok) {
      expect(search.results).toEqual([])
      expect(search.cql).toBe('type = "page" AND space = "ENG" AND text ~ "a\\"b"')
    }

    const read = await readConfluencePage(auth, { pageId: '101' })
    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.page.bodyText).toContain('Hello & welcome')
      expect(read.page.bodyText).toContain('[macro: info]')
      expect(read.page.bodyText).not.toContain('<script>')
      expect(read.page.hasMacros).toBe(true)
      expect(read.page.hasTables).toBe(true)
    }

    mode = 'large'
    await expect(
      requestConfluenceJson(auth, '/rest/api/content/101', { maxBytes: 256 })
    ).rejects.toMatchObject({ errorCode: 'responseTooLarge' })
  })

  it('requires explicit confirmation before POST/PUT and surfaces 409 conflicts without overwriting', async () => {
    const auth = makeAuth()

    // Default create does not send POST
    const createGate = await createConfluencePage(auth, {
      spaceKey: 'ENG',
      title: 'New Page',
      body: 'Hello'
    })
    expect(createGate.ok).toBe(false)
    if (!createGate.ok) {
      expect(createGate.errorCode).toBe('confirmationRequired')
      expect(createGate.confirmation?.action).toBe('create')
    }
    expect(recorded.some((r) => r.method === 'POST')).toBe(false)

    // Confirmed create sends POST
    const created = await createConfluencePage(auth, {
      spaceKey: 'ENG',
      title: 'New Page',
      body: 'Hello <world>',
      confirm: true
    })
    expect(created.ok).toBe(true)
    expect(recorded.find((r) => r.method === 'POST')?.body).toContain('&lt;world&gt;')

    // Default update reads page, warns about macros/tables, and does NOT send PUT
    const updateGate = await updateConfluencePage(auth, {
      pageId: '101',
      body: 'Plain overwrite'
    })
    expect(updateGate.ok).toBe(false)
    if (!updateGate.ok) {
      expect(updateGate.errorCode).toBe('confirmationRequired')
      expect(updateGate.confirmation?.currentVersion).toBe(3)
      expect(updateGate.confirmation?.nextVersion).toBe(4)
      expect(updateGate.confirmation?.lossRiskWarning).toContain('macros')
      expect(updateGate.confirmation?.lossRiskWarning).toContain('tables')
    }
    expect(recorded.some((r) => r.method === 'PUT')).toBe(false)

    // Confirmed update increments version.number and handles 409 conflict
    mode = 'conflict'
    const conflict = await updateConfluencePage(auth, {
      pageId: '101',
      body: 'New text',
      confirm: true
    })
    expect(conflict.ok).toBe(false)
    if (!conflict.ok) {
      expect(conflict.errorCode).toBe('conflict')
    }
    const putReq = recorded.find((r) => r.method === 'PUT')
    expect(putReq).toBeDefined()
    expect(JSON.parse(putReq?.body ?? '{}').version.number).toBe(4)
  })
})

describe('Confluence Data Center credential store protection & secret masking', () => {
  let tempHome = ''
  const originalHome = process.env.HOME

  beforeEach(async () => {
    tempHome = await mkdtemp(join(tmpdir(), 'confluence-home-'))
    process.env.HOME = tempHome
    await clearStoredConfluenceCredentials()
  })

  afterEach(async () => {
    _resetSecretStoreForTests()
    process.env.HOME = originalHome
    await rm(tempHome, { recursive: true, force: true })
  })

  it('seals secrets when safeStorage is available and never exposes them in status', async () => {
    const sealedPrefix = Buffer.from([0x76, 0x31, 0x30, 0x00, 0xff, 0xfe])
    setSecretStore({
      isEncryptionAvailable: () => true,
      encryptString: (v) => Buffer.concat([sealedPrefix, Buffer.from(v, 'utf-8')]),
      decryptString: (b) => b.subarray(sealedPrefix.length).toString('utf-8'),
      describeProtectionGap: () => null
    })
    await saveConfluenceCredential({
      baseUrl: 'https://wiki.internal.corp/confluence',
      authMode: 'token',
      account: 'Kim Dev',
      username: 'kim',
      serverVersion: '8.5.23',
      caFile: null,
      accessToken: 'my-secret-pat-999'
    })

    const rawEnc = await readFile(getConfluenceSecretPath())
    expect(rawEnc.subarray(0, sealedPrefix.length).equals(sealedPrefix)).toBe(true)

    const status = await getConfluenceDataCenterConnectionStatus()
    expect(status.configured).toBe(true)
    expect(status.credentialProtection).toBe('sealed')
    expect(JSON.stringify(status)).not.toContain('my-secret-pat-999')

    const loaded = await loadStoredConfluenceSecret({ force: true })
    expect(loaded).toEqual({ authMode: 'token', accessToken: 'my-secret-pat-999' })
  })

  it('falls back to owner-only plaintext (0600) when safeStorage is unavailable', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      setSecretStore({
        isEncryptionAvailable: () => false,
        encryptString: () => {
          throw new Error('unavailable')
        },
        decryptString: () => {
          throw new Error('unavailable')
        },
        describeProtectionGap: () => 'OS keyring unavailable'
      })
      const result = await connectConfluenceDataCenter({
        baseUrl: 'https://alice:pw@wiki.internal.corp',
        authMode: 'token',
        accessToken: 'tok'
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.errorCode).toBe('credentialsInUrl')
      }

      await saveConfluenceCredential({
        baseUrl: 'http://wiki.internal.corp/confluence',
        authMode: 'basic',
        account: 'Alice',
        username: 'alice',
        serverVersion: '8.5.23',
        caFile: null,
        password: 'basic-secret-password'
      })

      const fileStat = await stat(getConfluenceSecretPath())
      if (process.platform !== 'win32') {
        expect(fileStat.mode & 0o777).toBe(0o600)
      }
      const status = await getConfluenceDataCenterConnectionStatus()
      expect(status.credentialProtection).toBe('plaintext')
      expect(status.isHttp).toBe(true)
      expect(JSON.stringify(status)).not.toContain('basic-secret-password')
    } finally {
      warnSpy.mockRestore()
    }
  })
})
