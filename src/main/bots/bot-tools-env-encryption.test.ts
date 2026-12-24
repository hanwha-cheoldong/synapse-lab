import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { _resetSecretStoreForTests, setSecretStore } from '../../shared/secure-storage/secret-store'
import {
  botToolCredentialsPath,
  botToolCredentialsReader,
  useBotToolCredentialsRoot
} from './bot-tool-credentials'
import { withSavedBotToolEnv } from './bot-tools-env'
import { readBotToolDetails } from './bot-tool-details'
import {
  botToolsPath,
  changeBotToolEntries,
  readBotLaunchServers,
  readBotToolServers,
  writeBotToolServers
} from './bot-tools-file'

const dirs: string[] = []
const tempDir = (prefix: string): string => {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(dir)
  return dir
}

const FAKE_TOKEN = 'fake-mcp-env-token-9f8e7d6c'
const FAKE_TOKEN_2 = 'fake-mcp-env-token-updated-1a2b3c'

function installSecretStore(
  options: {
    available?: boolean
    encrypt?: (text: string) => Buffer
    decrypt?: (cipher: Buffer) => string
  } = {}
): void {
  const {
    available = true,
    encrypt = (text) => Buffer.from(`enc:${Buffer.from(text, 'utf8').toString('base64')}`, 'utf8'),
    decrypt = (cipher) =>
      Buffer.from(cipher.toString('utf8').replace(/^enc:/, ''), 'base64').toString('utf8')
  } = options
  setSecretStore({
    isEncryptionAvailable: () => available,
    encryptString: encrypt,
    decryptString: decrypt,
    describeProtectionGap: () => (available ? null : 'Keyring unavailable')
  })
}

function searchDirForText(root: string, needle: string): string[] {
  const hits: string[] = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name)
    if (entry.isDirectory()) {
      hits.push(...searchDirForText(full, needle))
    } else if (entry.isFile() && readFileSync(full, 'utf8').includes(needle)) {
      hits.push(full)
    }
  }
  return hits
}

beforeEach(() => {
  useBotToolCredentialsRoot(tempDir('mcp-env-creds-'))
  installSecretStore()
})

afterEach(() => {
  useBotToolCredentialsRoot(null)
  _resetSecretStoreForTests()
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('command MCP server env encryption', () => {
  it('seals env values on save and never leaves the plaintext token in storage files', async () => {
    const folder = tempDir('mcp-env-folder-')
    await writeBotToolServers(folder, [
      {
        name: 'sonar',
        command: 'npx',
        args: ['-y', '@fake/sonar'],
        env: { SONAR_TOKEN: FAKE_TOKEN }
      }
    ])

    expect(searchDirForText(folder, FAKE_TOKEN)).toEqual([])
    const credPath = botToolCredentialsPath(folder)
    expect(readFileSync(credPath, 'utf8')).not.toContain(FAKE_TOKEN)

    const [stored] = await readBotToolServers(folder)
    expect(stored && !('url' in stored) ? stored.env : undefined).toBeUndefined()
    const id = stored?.credential
    expect(id).toBeTruthy()
    expect(botToolCredentialsReader(folder).env(id!)?.env).toEqual({ SONAR_TOKEN: FAKE_TOKEN })

    const details = await readBotToolDetails(folder, 'sonar')
    expect(details.server).toEqual({
      name: 'sonar',
      command: 'npx',
      args: ['-y', '@fake/sonar'],
      env: [{ key: 'SONAR_TOKEN', configured: true }]
    })
    expect(JSON.stringify(details)).not.toContain(FAKE_TOKEN)

    const launched = await readBotLaunchServers(folder)
    expect(launched.servers[0]).toMatchObject({ name: 'sonar', env: { SONAR_TOKEN: FAKE_TOKEN } })
  })

  it('auto-migrates legacy inline env on read without leaving plaintext backup files', async () => {
    const folder = tempDir('mcp-env-legacy-')
    mkdirSync(join(folder, '.orca'), { recursive: true })
    writeFileSync(
      botToolsPath(folder),
      JSON.stringify({
        servers: [
          {
            name: 'sonar',
            command: 'npx',
            args: ['-y', '@fake/sonar'],
            env: { SONAR_TOKEN: FAKE_TOKEN }
          }
        ]
      })
    )

    const [migrated] = await readBotToolServers(folder)
    expect(migrated?.credential).toBeTruthy()
    expect(searchDirForText(folder, FAKE_TOKEN)).toEqual([])
    expect(readFileSync(botToolCredentialsPath(folder), 'utf8')).not.toContain(FAKE_TOKEN)
    expect(readdirSync(join(folder, '.orca'))).toEqual(['bot-tools.json'])

    const launched = await readBotLaunchServers(folder)
    expect(launched.servers[0]).toMatchObject({ name: 'sonar', env: { SONAR_TOKEN: FAKE_TOKEN } })
  })

  it('keeps legacy inline env on migration failure and retries on the next read', async () => {
    const folder = tempDir('mcp-env-retry-')
    mkdirSync(join(folder, '.orca'), { recursive: true })
    writeFileSync(
      botToolsPath(folder),
      JSON.stringify({
        servers: [
          {
            name: 'sonar',
            command: 'npx',
            args: ['-y', '@fake/sonar'],
            env: { SONAR_TOKEN: FAKE_TOKEN }
          }
        ]
      })
    )

    installSecretStore({
      available: true,
      encrypt: () => {
        throw new Error('simulated keychain failure')
      }
    })
    const [duringFailure] = await readBotToolServers(folder)
    expect(duringFailure && !('url' in duringFailure) ? duringFailure.env : undefined).toEqual({
      SONAR_TOKEN: FAKE_TOKEN
    })

    installSecretStore({ available: true })
    const [afterRetry] = await readBotToolServers(folder)
    expect(afterRetry?.credential).toBeTruthy()
    expect(searchDirForText(folder, FAKE_TOKEN)).toEqual([])
    expect(botToolCredentialsReader(folder).env(afterRetry!.credential!)?.env).toEqual({
      SONAR_TOKEN: FAKE_TOKEN
    })
  })

  it('updates, clears, and deletes sealed env credentials properly', async () => {
    const folder = tempDir('mcp-env-edit-')
    await writeBotToolServers(folder, [
      {
        name: 'sonar',
        command: 'npx',
        args: ['-y', '@fake/sonar'],
        env: { SONAR_TOKEN: FAKE_TOKEN }
      }
    ])
    const [initial] = await readBotToolServers(folder)
    const id = initial!.credential!
    expect(await withSavedBotToolEnv(folder, initial!)).toMatchObject({
      env: { SONAR_TOKEN: FAKE_TOKEN }
    })

    await writeBotToolServers(folder, [
      {
        name: 'sonar',
        command: 'npx',
        args: ['-y', '@fake/sonar'],
        env: { SONAR_TOKEN: FAKE_TOKEN_2 },
        credential: id
      }
    ])
    expect(botToolCredentialsReader(folder).env(id)?.env).toEqual({ SONAR_TOKEN: FAKE_TOKEN_2 })
    expect(readFileSync(botToolCredentialsPath(folder), 'utf8')).not.toContain(FAKE_TOKEN)
    expect(readFileSync(botToolCredentialsPath(folder), 'utf8')).not.toContain(FAKE_TOKEN_2)

    await writeBotToolServers(folder, [
      { name: 'sonar', command: 'npx', args: ['-y', '@fake/sonar'], env: {} }
    ])
    const [cleared] = await readBotToolServers(folder)
    expect(cleared?.credential).toBeUndefined()
    expect(botToolCredentialsReader(folder).env(id)).toBeNull()

    await writeBotToolServers(folder, [
      {
        name: 'sonar',
        command: 'npx',
        args: ['-y', '@fake/sonar'],
        env: { SONAR_TOKEN: FAKE_TOKEN }
      }
    ])
    const [readded] = await readBotToolServers(folder)
    await writeBotToolServers(folder, [])
    expect(botToolCredentialsReader(folder).env(readded!.credential!)).toBeNull()
  })

  it('refuses new env values when OS keyring is unavailable while keeping legacy servers working', async () => {
    const folder = tempDir('mcp-env-nokeyring-')
    mkdirSync(join(folder, '.orca'), { recursive: true })
    writeFileSync(
      botToolsPath(folder),
      JSON.stringify({
        servers: [
          {
            name: 'legacy',
            command: 'npx',
            args: ['-y', '@fake/legacy'],
            env: { LEGACY_TOKEN: FAKE_TOKEN }
          }
        ]
      })
    )

    installSecretStore({ available: false })
    const [legacy] = await readBotToolServers(folder)
    expect(legacy && !('url' in legacy) ? legacy.env : undefined).toEqual({
      LEGACY_TOKEN: FAKE_TOKEN
    })

    // Toggling extra metadata on the unchanged legacy entry still works.
    await changeBotToolEntries(folder, (entries) =>
      entries.map((entry) => ({ ...entry, extras: { ...entry.extras, agentsOff: ['codex'] } }))
    )

    // Saving a new env value is refused.
    await expect(
      writeBotToolServers(folder, [
        legacy!,
        { name: 'new-srv', command: 'npx', args: ['-y', '@fake/new'], env: { TOKEN: FAKE_TOKEN_2 } }
      ])
    ).rejects.toThrow(/keyring/i)

    const [stillThere] = await readBotToolServers(folder)
    expect(stillThere && !('url' in stillThere) ? stillThere.env : undefined).toEqual({
      LEGACY_TOKEN: FAKE_TOKEN
    })
  })
})
