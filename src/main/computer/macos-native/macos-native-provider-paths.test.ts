import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { inspectMacOSComputerUseApp } from './macos-native-provider-paths'

const tempDirs: string[] = []

function makeTempCheckout(): { root: string; mainDir: string } {
  const root = mkdtempSync(join(tmpdir(), 'synapse-lab-computer-use-paths-'))
  tempDirs.push(root)
  const mainDir = join(root, 'out', 'main')
  mkdirSync(mainDir, { recursive: true })
  return { root, mainDir }
}

function createHelperBundle(root: string, appName: string, mtimeSeconds?: number): string {
  const appPath = join(root, 'native', 'computer-use-macos', '.build', 'release', appName)
  const execDir = join(appPath, 'Contents', 'MacOS')
  const execPath = join(execDir, 'orca-computer-use-macos')
  mkdirSync(execDir, { recursive: true })
  writeFileSync(execPath, '')
  if (mtimeSeconds !== undefined) {
    utimesSync(execPath, mtimeSeconds, mtimeSeconds)
  }
  return appPath
}

afterEach(() => {
  delete process.env.ORCA_COMPUTER_MACOS_HELPER_APP_PATH
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true })
  }
})

describe('inspectMacOSComputerUseApp', () => {
  it('ignores legacy Orca and Adehone helper bundles in dev checkouts', async () => {
    const { root, mainDir } = makeTempCheckout()
    createHelperBundle(root, 'Synapse Lab Computer Use.app')
    createHelperBundle(root, 'Adehone Computer Use.app')

    expect(await inspectMacOSComputerUseApp(mainDir)).toEqual({ state: 'missing', appPath: null })
  })

  it('selects only Synapse Lab Computer Use.app when legacy bundles also exist', async () => {
    const { root, mainDir } = makeTempCheckout()
    createHelperBundle(root, 'Synapse Lab Computer Use.app')
    createHelperBundle(root, 'Adehone Computer Use.app')
    const expected = createHelperBundle(root, 'Synapse Lab Computer Use.app', 2_000_000_000)

    expect(await inspectMacOSComputerUseApp(mainDir)).toEqual({ state: 'ready', appPath: expected })
  })

  it('marks dev helper app stale when source files are newer than the executable', async () => {
    const { root, mainDir } = makeTempCheckout()
    const appPath = createHelperBundle(root, 'Synapse Lab Computer Use.app', 1_700_000_000)
    const sourceDir = join(root, 'native', 'computer-use-macos', 'Sources', 'Core')
    const sourceFile = join(sourceDir, 'PermissionWindowCopy.swift')
    mkdirSync(sourceDir, { recursive: true })
    writeFileSync(sourceFile, '')
    utimesSync(sourceFile, 1_800_000_000, 1_800_000_000)

    expect(await inspectMacOSComputerUseApp(mainDir)).toEqual({ state: 'stale', appPath })
  })
})
