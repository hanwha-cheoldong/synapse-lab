import { mkdtempSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readBotToolServers } from './tools/bot-tools-file'
import { botToolProblems } from './tools/bot-tools-host'
import { useBotToolCredentialsRoot } from './tools/bot-tool-credentials'
import { botToolsPath } from './tools/bot-tools-path'

const roots: string[] = []

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'claude-saved-key-credentials-'))
  roots.push(root)
  useBotToolCredentialsRoot(root)
})

afterEach(async () => {
  useBotToolCredentialsRoot(null)
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** A stand-in Claude Code that only answers `--version`. */
async function useStubHome(version: string) {
  const folder = await mkdtemp(join(tmpdir(), 'claude-saved-key-problems-'))
  roots.push(folder)
  const stub = join(folder, 'claude.cjs')
  await writeFile(stub, `console.log('${version} (Claude Code)')\n`)
  await mkdir(join(folder, '.orca'), { recursive: true })
  await writeFile(
    botToolsPath(folder),
    JSON.stringify({
      servers: [{ name: 'keyed', command: 'run', args: [], env: { API_KEY: 'fake-env-value-000' } }]
    })
  )
  return {
    botId: 'bot-1',
    agent: 'claude' as const,
    folder,
    signInFolder: join(folder, 'sign-in'),
    otherBotFolders: [],
    command: process.execPath,
    prefixArgs: [stub],
    env: { PATH: process.env.PATH ?? '' },
    accountHome: null
  }
}

it('names the versions on a saved-value server, even in a check that starts no command', async () => {
  const home = await useStubHome('2.1.100')
  // The first read may move an inline value to the credential store; the check changes nothing after.
  await readBotToolServers(home.folder)
  const before = await readFile(botToolsPath(home.folder), 'utf8')
  const problems = await botToolProblems(home, { remote: true })
  expect(problems.keyed).toMatchObject({
    kind: 'failed',
    reason: 'cli-version',
    cli: { current: '2.1.100', required: '2.1.326' }
  })
  expect(JSON.stringify(problems)).not.toContain('fake-env-value-000')
  // The saved server and its value stay as they were.
  expect(await readFile(botToolsPath(home.folder), 'utf8')).toBe(before)
})

it('says nothing on a supported CLI', async () => {
  expect(await botToolProblems(await useStubHome('2.1.326'), { remote: true })).toEqual({})
})
