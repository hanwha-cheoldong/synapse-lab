import { existsSync } from 'node:fs'
import { access, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  currentWorkerEntryLayout,
  resolveDevCheckoutRoot
} from '../../worker-threads/worker-thread-entry-path'

export const MACOS_COMPUTER_USE_HELPER_APP_NAME = 'Synapse Lab Computer Use.app'
export const MACOS_COMPUTER_USE_MISSING_MESSAGE =
  'Synapse Lab Computer Use.app was not found. For local development, run pnpm build:computer-macos and restart Synapse Lab from this worktree.'
export const MACOS_COMPUTER_USE_STALE_MESSAGE =
  'Synapse Lab Computer Use.app is outdated. For local development, run pnpm build:computer-macos and restart Synapse Lab from this worktree.'

const HELPER_EXECUTABLE_REL = join('Contents', 'MacOS', 'orca-computer-use-macos')
const DEV_HELPER_REL = join(
  'native/computer-use-macos/.build/release',
  MACOS_COMPUTER_USE_HELPER_APP_NAME
)
const DEV_HELPER_INPUT_RELS = [
  'native/computer-use-macos/Package.swift',
  'native/computer-use-macos/Sources',
  'config/scripts/native-build/macos/build-computer-macos.mjs',
  'resources/build/icon.icns'
]

export type MacOSComputerUseAppInspection =
  | { state: 'ready'; appPath: string }
  | { state: 'missing'; appPath: string | null }
  | { state: 'stale'; appPath: string }

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath)
    return true
  } catch {
    return false
  }
}

async function latestMtimeMs(targetPath: string): Promise<number> {
  let latest = 0
  let stats
  try {
    stats = await stat(targetPath)
  } catch {
    return latest
  }
  if (!stats.isDirectory()) {
    return stats.mtimeMs
  }
  const entries = await readdir(targetPath, { withFileTypes: true })
  const entryMtimes = await Promise.all(
    entries.map((entry) => latestMtimeMs(join(targetPath, entry.name)))
  )
  for (const entryMtime of entryMtimes) {
    if (entryMtime > latest) {
      latest = entryMtime
    }
  }
  return latest
}

export async function isDevMacOSComputerUseAppStale(
  appPath: string,
  checkoutRoot: string
): Promise<boolean> {
  const executablePath = join(appPath, HELPER_EXECUTABLE_REL)
  let executableMtimeMs: number
  try {
    executableMtimeMs = (await stat(executablePath)).mtimeMs
  } catch {
    return false
  }
  const sourceMtimes = await Promise.all(
    DEV_HELPER_INPUT_RELS.map((rel) => latestMtimeMs(join(checkoutRoot, rel)))
  )
  return Math.max(...sourceMtimes) > executableMtimeMs
}

export async function inspectMacOSComputerUseApp(
  baseDir: string = __dirname
): Promise<MacOSComputerUseAppInspection> {
  const override = process.env.ORCA_COMPUTER_MACOS_HELPER_APP_PATH
  if (override && (await pathExists(override))) {
    return { state: 'ready', appPath: override }
  }

  const layout = currentWorkerEntryLayout(baseDir)
  if (layout.resourcesPath) {
    const packagedApp = join(layout.resourcesPath, MACOS_COMPUTER_USE_HELPER_APP_NAME)
    if (await pathExists(packagedApp)) {
      return { state: 'ready', appPath: packagedApp }
    }
  }

  // Resolve dev builds from the bundle dir (never process.cwd()), and omit them in packaged builds.
  const checkoutRoot = resolveDevCheckoutRoot(layout)
  if (!checkoutRoot) {
    return { state: 'missing', appPath: null }
  }
  const devApp = join(checkoutRoot, DEV_HELPER_REL)
  if (!(await pathExists(devApp))) {
    return { state: 'missing', appPath: null }
  }
  if (!(await pathExists(join(devApp, HELPER_EXECUTABLE_REL)))) {
    return { state: 'missing', appPath: devApp }
  }
  if (await isDevMacOSComputerUseAppStale(devApp, checkoutRoot)) {
    return { state: 'stale', appPath: devApp }
  }
  return { state: 'ready', appPath: devApp }
}

export function macOSComputerUseAppCandidates(): string[] {
  const override = process.env.ORCA_COMPUTER_MACOS_HELPER_APP_PATH
  const layout = currentWorkerEntryLayout(__dirname)
  const packaged = layout.resourcesPath
    ? [join(layout.resourcesPath, MACOS_COMPUTER_USE_HELPER_APP_NAME)]
    : []
  // Resolve dev builds from the bundle dir (never process.cwd()), and omit them in packaged builds.
  const checkoutRoot = resolveDevCheckoutRoot(layout)
  const dev = checkoutRoot
    ? [join(checkoutRoot, DEV_HELPER_REL)]
    : []
  return [...(override ? [override] : []), ...packaged, ...dev]
}

export function resolveMacOSComputerUseAppPath(): string | null {
  return macOSComputerUseAppCandidates().find((candidate) => existsSync(candidate)) ?? null
}

export function resolveMacOSComputerUseExecutablePath(): string | null {
  const appPath = resolveMacOSComputerUseAppPath()
  if (!appPath) {
    return null
  }
  const executablePath = join(appPath, HELPER_EXECUTABLE_REL)
  return existsSync(executablePath) ? executablePath : null
}
