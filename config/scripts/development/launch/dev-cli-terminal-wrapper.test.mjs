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
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { prepareDevCliTerminalWrappers } from './dev-cli-terminal-wrapper.mjs'

const roots = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe.skipIf(process.platform === 'win32')('dev CLI terminal wrappers over a symlink', () => {
  it('replaces the link and leaves the installed launcher it pointed to unchanged', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'dev-wrapper-link-'))
    roots.push(root)
    const installed = path.join(root, 'installed-orca')
    const userDataPath = path.join(root, 'orca-dev')
    const wrapperPath = path.join(userDataPath, 'cli', 'bin', 'orca')
    mkdirSync(path.dirname(wrapperPath), { recursive: true })
    writeFileSync(installed, 'signed installed launcher')
    symlinkSync(installed, wrapperPath)

    prepareDevCliTerminalWrappers({
      repoRoot: path.join(root, 'repo'),
      userDataPath,
      electronExecutable: '/electron'
    })

    expect(readFileSync(installed, 'utf8')).toBe('signed installed launcher')
    const stats = lstatSync(wrapperPath)
    expect(stats.isFile()).toBe(true)
    expect(stats.mode & 0o100).toBe(0o100)
  })
})
