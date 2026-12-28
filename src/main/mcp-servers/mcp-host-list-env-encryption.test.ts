// Environment values of command servers on the settings server list: sealed on save, never shown
// again, handed to the server only as environment, and changed or removed one server at a time.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { _resetSecretStoreForTests, setSecretStore } from '../../shared/secure-storage/secret-store'
import { useBotToolCredentialsRoot } from '../bots/tools/bot-tool-credentials'
import { botToolsPath } from '../bots/tools/bot-tools-file'
import {
  listMcpServers,
  mcpServerDetails,
  readMcpHostList,
  removeMcpServer,
  updateMcpServer
} from './mcp-host-list'
import { addMcpServers } from './mcp-host-list-add'
import { mcpServerConnection } from './mcp-server-connection'

const TOKEN = 'fake-settings-env-token-7a6b5c'
const NEW_TOKEN = 'fake-settings-env-token-new-4d3e2f'
const OTHER = 'fake-other-server-token-1f2e3d'
const dirs: string[] = []
const tempDir = (prefix: string): string => {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(dir)
  return dir
}
let folder = ''
let credentials = ''

function installSecretStore(available = true, hostKey = false): void {
  setSecretStore({
    isEncryptionAvailable: () => available,
    encryptString: (text) => Buffer.from(Buffer.from(text).toString('base64')),
    decryptString: (cipher) => Buffer.from(cipher.toString(), 'base64').toString(),
    describeProtectionGap: () => (available ? null : 'Keyring unavailable'),
    describeSealing: () =>
      !available
        ? { kind: 'none', reason: 'Keyring unavailable' }
        : hostKey
          ? { kind: 'host-key', warning: 'Different protection level' }
          : { kind: 'os-keychain' }
  })
}

beforeEach(() => {
  folder = tempDir('mcp-host-env-')
  credentials = tempDir('mcp-host-env-credentials-')
  useBotToolCredentialsRoot(credentials)
  installSecretStore()
})

afterEach(() => {
  useBotToolCredentialsRoot(null)
  _resetSecretStoreForTests()
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

const textUnder = (root: string): string =>
  readdirSync(root, { withFileTypes: true })
    .map((entry) => {
      const path = join(root, entry.name)
      return entry.isDirectory() ? textUnder(path) : readFileSync(path, 'utf8')
    })
    .join('\n')

/** Every byte of the server list and the credential store. */
const onDisk = (): string => textUnder(folder) + textUnder(credentials)

const command = (name: string, env: Record<string, string>) => ({
  name,
  command: 'npx',
  args: ['-y', `@fake/${name}`],
  env
})

const add = (name: string, env: Record<string, string>) =>
  addMcpServers([command(name, env)], { nameGiven: true }, folder).then(([added]) => added!)

/** What `orca mcp exec <id>` is handed to start the server with. */
const connect = (id: string) =>
  mcpServerConnection(
    {
      bots: { enabled: () => false, list: () => [] },
      lookAround: { botOfLook: () => null, botOfTidyUp: () => null }
    },
    { id, agent: 'claude', workspaceId: null },
    { folder, relay: { grant: async () => ({ origin: 'http://127.0.0.1:1', token: 't' }) } }
  )

const envInput = async (id: string, env: { key: string; value?: string; keep?: true }[]) => {
  const { version } = await mcpServerDetails(id, folder)
  return updateMcpServer(
    id,
    version,
    { name: 'sonar', command: 'npx', args: ['-y', '@fake/sonar'], env },
    {},
    folder
  )
}

describe('environment values on the settings server list', () => {
  it('are sealed on save, masked for the editor, and handed over only as environment', async () => {
    const { id } = await add('sonar', { SONAR_TOKEN: TOKEN })

    expect(onDisk()).not.toContain(TOKEN)
    const details = await mcpServerDetails(id, folder)
    expect(details.server).toMatchObject({ env: [{ key: 'SONAR_TOKEN', configured: true }] })
    expect(JSON.stringify([details, await listMcpServers(folder)])).not.toContain(TOKEN)
    expect(await connect(id)).toEqual({
      on: true,
      command: 'npx',
      args: ['-y', '@fake/sonar'],
      env: { SONAR_TOKEN: TOKEN }
    })
  })

  it('move out of a legacy file on first read, leaving no plaintext or extra file', async () => {
    mkdirSync(join(folder, '.orca'), { recursive: true })
    writeFileSync(
      botToolsPath(folder),
      JSON.stringify({ servers: [{ ...command('sonar', { T: TOKEN }), id: 'id-legacy-01' }] })
    )

    expect((await listMcpServers(folder)).map((server) => server.name)).toEqual(['sonar'])

    expect(onDisk()).not.toContain(TOKEN)
    expect(readdirSync(join(folder, '.orca'))).toEqual(['bot-tools.json'])
    expect(await connect('id-legacy-01')).toMatchObject({ env: { T: TOKEN } })
  })

  it('change, clear and go with their server, leaving another server’s values alone', async () => {
    const { id } = await add('sonar', { SONAR_TOKEN: TOKEN })
    const other = await add('other', { OTHER_TOKEN: OTHER })
    const sealedCount = () =>
      readdirSync(credentials).map((file) =>
        Object.keys(JSON.parse(readFileSync(join(credentials, file), 'utf8')).credentials)
      )[0]?.length ?? 0

    await envInput(id, [{ key: 'SONAR_TOKEN', value: NEW_TOKEN }])
    expect(await connect(id)).toMatchObject({ env: { SONAR_TOKEN: NEW_TOKEN } })
    expect(sealedCount()).toBe(2)
    expect(onDisk()).not.toContain(NEW_TOKEN)

    await envInput(id, [])
    expect(await connect(id)).toMatchObject({ env: {} })
    expect(sealedCount()).toBe(1)

    await envInput(id, [{ key: 'SONAR_TOKEN', value: TOKEN }])
    await removeMcpServer(id, folder)
    expect(sealedCount()).toBe(1)
    expect(await connect(other.id)).toMatchObject({ env: { OTHER_TOKEN: OTHER } })
  })

  it('are refused, and nothing written, while the keyring is unavailable', async () => {
    const { id } = await add('sonar', { SONAR_TOKEN: TOKEN })
    installSecretStore(false)
    const before = onDisk()

    await expect(add('new', { NEW_TOKEN })).rejects.toThrow(/keyring/i)
    await expect(envInput(id, [{ key: 'SONAR_TOKEN', value: NEW_TOKEN }])).rejects.toThrow(
      /keyring/i
    )

    expect(onDisk()).toBe(before)
    expect((await readMcpHostList(folder)).secretSealing).toMatchObject({ kind: 'none' })
  })

  it('tell the settings page when a remote host seals them differently', async () => {
    installSecretStore(true, true)
    expect((await readMcpHostList(folder)).secretSealing).toMatchObject({ kind: 'host-key' })
  })
})
