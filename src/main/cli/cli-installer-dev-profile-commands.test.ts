import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CliInstaller } from './cli-installer'
import { ensureDevLauncher } from './launchers/cli-dev-launcher'

const devCliWrapperModulePath =
  '../../../config/scripts/development/launch/dev-cli-terminal-wrapper.mjs'

let root: string
let installed: string
let defaultCommand: string

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'cli-dev-profile-')))
  installed = join(root, 'Fake.app/Contents/Resources/bin/orca')
  defaultCommand = join(root, 'default-bin/orca')
  mkdirSync(dirname(installed), { recursive: true })
  mkdirSync(dirname(defaultCommand))
  writeFileSync(installed, '#!/bin/sh\n')
  chmodSync(installed, 0o755)
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

function packagedInstaller(firstPathDirectory: string): CliInstaller {
  return new CliInstaller({
    platform: 'darwin',
    isPackaged: true,
    userDataPath: join(root, 'packaged-data'),
    resourcesPath: join(root, 'Fake.app/Contents/Resources'),
    homePath: join(root, 'home'),
    processPathEnv: `${firstPathDirectory}:${dirname(defaultCommand)}`,
    commandPathOverride: null,
    defaultMacCommandPath: defaultCommand,
    privilegedRunner: async () => {
      throw new Error('unexpected privilege request')
    }
  })
}

async function writeDevProfileLauncher(): Promise<string> {
  const cliEntryPath = join(root, 'repo/out/cli/index.js')
  mkdirSync(dirname(cliEntryPath), { recursive: true })
  writeFileSync(cliEntryPath, '')
  const userDataPath = join(root, 'any profile name')
  await ensureDevLauncher({
    platform: 'darwin',
    userDataPath,
    execPath: process.execPath,
    cliEntryPath,
    commandName: 'orca-dev'
  })
  return join(userDataPath, 'cli/bin')
}

describe.skipIf(process.platform === 'win32')('packaged CLI registration and dev commands', () => {
  it('registers at the default path and never replaces or removes a dev launcher', async () => {
    const devBin = await writeDevProfileLauncher()
    const devLauncher = readFileSync(join(devBin, 'orca'), 'utf8')

    const status = await packagedInstaller(devBin).install()
    expect(status).toMatchObject({ state: 'installed', commandPath: defaultCommand })
    await packagedInstaller(devBin).remove()

    expect(lstatSync(join(devBin, 'orca')).isFile()).toBe(true)
    expect(readFileSync(join(devBin, 'orca'), 'utf8')).toBe(devLauncher)
  })

  it('does not adopt or remove an existing dev-folder link to the installed launcher', async () => {
    const devBin = await writeDevProfileLauncher()
    unlinkSync(join(devBin, 'orca'))
    symlinkSync(installed, join(devBin, 'orca'))

    expect(await packagedInstaller(devBin).getStatus()).toMatchObject({
      state: 'not_installed',
      commandPath: defaultCommand
    })
    await packagedInstaller(devBin).remove()

    expect(readlinkSync(join(devBin, 'orca'))).toBe(installed)
  })

  it('skips the checkout wrapper folder instead of refusing to register', async () => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: dynamic import of a relative JS module in test.
    const { prepareDevCliTerminalWrappers } = (await import(devCliWrapperModulePath)) as {
      prepareDevCliTerminalWrappers: (args: {
        repoRoot: string
        userDataPath: string
        electronExecutable: string
        platform: NodeJS.Platform
      }) => { binDir: string }
    }
    const { binDir } = prepareDevCliTerminalWrappers({
      repoRoot: join(root, 'repo'),
      userDataPath: join(root, 'wrapper-profile'),
      electronExecutable: '/electron',
      platform: 'darwin'
    })

    expect(await packagedInstaller(binDir).install()).toMatchObject({
      state: 'installed',
      commandPath: defaultCommand
    })
  })

  it('keeps a registration in a shared folder that only links the dev command', async () => {
    const devBin = await writeDevProfileLauncher()
    const sharedBin = join(root, 'shared-bin')
    mkdirSync(sharedBin)
    symlinkSync(installed, join(sharedBin, 'orca'))
    symlinkSync(join(devBin, 'orca-dev'), join(sharedBin, 'orca-dev'))

    expect(await packagedInstaller(sharedBin).getStatus()).toMatchObject({
      state: 'installed',
      commandPath: join(sharedBin, 'orca')
    })
  })
})
