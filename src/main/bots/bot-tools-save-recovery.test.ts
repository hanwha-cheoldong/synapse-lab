// A save that stops half way (app quit or crash) must lose nothing and leave no unsealed copy, on the
// bot tools path and the settings server list alike.
import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _resetSecretStoreForTests, setSecretStore } from '../../shared/secure-storage/secret-store'
import { mcpServersForLaunch } from '../mcp-servers/mcp-host-list-launch'
import { listMcpServers } from '../mcp-servers/mcp-host-list'
import { useBotToolCredentialsRoot } from './tools/bot-tool-credentials'
import { botToolsPath, readBotLaunchServers } from './tools/bot-tools-file'

type Hook = { after?: (call: 'rename' | 'link', from: string, to: string) => void }
const hook = vi.hoisted((): Hook => ({}))
vi.mock('node:fs', async (load) => {
  const real = await load<typeof fs>()
  return {
    ...real,
    renameSync: (from: string, to: string) => {
      real.renameSync(from, to)
      hook.after?.('rename', from, to)
    },
    linkSync: (from: string, to: string) => {
      real.linkSync(from, to)
      hook.after?.('link', from, to)
    }
  }
})

const TOKEN = 'fake-recovery-token-5e4d3c'
const dirs: string[] = []
let base = ''
let live = ''
let folder = ''

beforeEach(() => {
  base = fs.mkdtempSync(join(tmpdir(), 'mcp-save-recovery-'))
  dirs.push(base)
  live = join(base, 'live')
  folder = join(live, 'home')
  useBotToolCredentialsRoot(join(live, 'credentials'))
  setSecretStore({
    isEncryptionAvailable: () => true,
    encryptString: (text) => Buffer.from(Buffer.from(text).toString('base64')),
    decryptString: (cipher) => Buffer.from(cipher.toString(), 'base64').toString(),
    describeProtectionGap: () => null
  })
  fs.mkdirSync(join(folder, '.orca'), { recursive: true })
  fs.writeFileSync(
    botToolsPath(folder),
    JSON.stringify({
      servers: [{ name: 'sonar', command: 'npx', args: [], env: { T: TOKEN }, id: 'id-sonar-001' }]
    })
  )
})

afterEach(() => {
  delete hook.after
  useBotToolCredentialsRoot(null)
  _resetSecretStoreForTests()
  for (const dir of dirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

const filesHolding = (root: string): string[] =>
  fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) {
      return filesHolding(path)
    }
    return fs.readFileSync(path, 'utf8').includes(TOKEN) ? [path] : []
  })

type StopPoint = 'old-file-moved-aside' | 'new-file-in-place'

/** Leaves the disk as it was when the first save of the legacy file stopped at `point`. */
async function stopSaveAt(point: StopPoint): Promise<void> {
  const target = botToolsPath(folder)
  const copy = join(base, 'stopped')
  hook.after = (call, from, to) => {
    const movedAside = call === 'rename' && from === target
    const inPlace = call === 'link' && to === target
    if (point === 'old-file-moved-aside' ? movedAside : inPlace) {
      fs.cpSync(live, copy, { recursive: true })
    }
  }
  await readBotLaunchServers(folder)
  delete hook.after
  fs.rmSync(live, { recursive: true, force: true })
  fs.cpSync(copy, live, { recursive: true })
}

const paths = {
  'bot tools': async () => (await readBotLaunchServers(folder)).servers,
  'settings server list': async () => {
    const listed = await listMcpServers(folder)
    expect(listed.map((server) => server.name)).toEqual(['sonar'])
    return (await mcpServersForLaunch('claude', 'any', folder)).servers
  }
}

describe.each(Object.entries(paths))('a save that stopped half way (%s)', (_label, read) => {
  it.each<StopPoint>(['old-file-moved-aside', 'new-file-in-place'])(
    'keeps the server and its value and leaves no unsealed copy (%s)',
    async (point) => {
      await stopSaveAt(point)
      expect(filesHolding(live)).not.toEqual([])

      expect(await read()).toEqual([expect.objectContaining({ name: 'sonar', env: { T: TOKEN } })])

      expect(filesHolding(live)).toEqual([])
      expect(fs.readdirSync(join(folder, '.orca'))).toEqual(['bot-tools.json'])
    }
  )
})

describe('a read while another process is saving', () => {
  // The test runner's parent stands in for the other Orca: a live process that is not this one.
  const scratch = () => `${botToolsPath(folder)}.${process.ppid}.0a1b2c3d.tmp`

  it('leaves that save alone, and finishes it once the writer has gone quiet', async () => {
    const target = botToolsPath(folder)
    const legacy = fs.readFileSync(target, 'utf8')
    fs.writeFileSync(scratch(), '{"servers":[]}')
    fs.renameSync(target, `${target}.orca-guarded`)

    await readBotLaunchServers(folder)

    expect(fs.readFileSync(`${target}.orca-guarded`, 'utf8')).toBe(legacy)
    expect(fs.readFileSync(scratch(), 'utf8')).toBe('{"servers":[]}')
    expect(fs.existsSync(target)).toBe(false)

    const longAgo = new Date('2020-01-01T00:00:00Z')
    fs.utimesSync(scratch(), longAgo, longAgo)
    const { servers } = await readBotLaunchServers(folder)

    expect(servers).toEqual([expect.objectContaining({ env: { T: TOKEN } })])
    expect(filesHolding(live)).toEqual([])
  })

  it('never puts a moved-aside file over a newer one', async () => {
    const target = botToolsPath(folder)
    fs.writeFileSync(`${target}.orca-guarded`, fs.readFileSync(target))
    fs.writeFileSync(target, '{"servers":[{"name":"newer","command":"npx","args":[]}]}')

    const { servers } = await readBotLaunchServers(folder)

    expect(servers.map((server) => server.name)).toEqual(['newer'])
    expect(filesHolding(live)).toEqual([])
  })
})
