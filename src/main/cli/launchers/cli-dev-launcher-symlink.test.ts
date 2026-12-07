import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ensureDevLauncher } from './cli-dev-launcher'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe.skipIf(process.platform === 'win32')('ensureDevLauncher over a symlink', () => {
  it('replaces the link and leaves the installed launcher it pointed to unchanged', async () => {
    const root = mkdtempSync(join(tmpdir(), 'dev-launcher-link-'))
    roots.push(root)
    const installed = join(root, 'installed-orca')
    const binDir = join(root, 'orca-dev', 'cli', 'bin')
    const cliEntryPath = join(root, 'index.js')
    mkdirSync(binDir, { recursive: true })
    writeFileSync(cliEntryPath, '')
    writeFileSync(installed, 'signed installed launcher')
    // Both names the writer publishes.
    const launchers = [join(binDir, 'orca-dev'), join(binDir, 'orca')]
    for (const launcher of launchers) {
      symlinkSync(installed, launcher)
    }

    await ensureDevLauncher({
      platform: process.platform,
      userDataPath: join(root, 'orca-dev'),
      execPath: process.execPath,
      cliEntryPath,
      commandName: 'orca-dev'
    })

    expect(readFileSync(installed, 'utf8')).toBe('signed installed launcher')
    for (const launcher of launchers) {
      const stats = lstatSync(launcher)
      expect(stats.isFile()).toBe(true)
      expect(stats.mode & 0o100).toBe(0o100)
    }
  })
})
