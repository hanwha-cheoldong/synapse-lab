import { existsSync, readdirSync, statSync } from 'node:fs'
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

function latestMtimeMs(targetPath: string): number {
  let latest = 0
  let stats
  try {
    stats = statSync(targetPath)
  } catch {
    return latest
  }
  if (!stats.isDirectory()) {
    return stats.mtimeMs
  }
  for (const entry of readdirSync(targetPath, { withFileTypes: true })) {
    const entryMtime = latestMtimeMs(join(targetPath, entry.name))
    if (entryMtime > latest) {
      latest = entryMtime
    }
  }
  return latest
}

export function isDevMacOSComputerUseAppStale(appPath: string, checkoutRoot: string): boolean {
  const executablePath = join(appPath, HELPER_EXECUTABLE_REL)
  let executableMtimeMs: number
  try {
    executableMtimeMs = statSync(executablePath).mtimeMs
  } catch {
    return false
  }
  const latestSourceMtimeMs = Math.max(
    ...DEV_HELPER_INPUT_RELS.map((rel) => latestMtimeMs(join(checkoutRoot, rel)))
  )
  return latestSourceMtimeMs > executableMtimeMs
}

export function inspectMacOSComputerUseApp(
  baseDir: string = __dirname
): MacOSComputerUseAppInspection {
  const override = process.env.ORCA_COMPUTER_MACOS_HELPER_APP_PATH
  if (override && existsSync(override)) {
    return { state: 'ready', appPath: override }
  }

  const layout = currentWorkerEntryLayout(baseDir)
  if (layout.resourcesPath) {
    const packagedApp = join(layout.resourcesPath, MACOS_COMPUTER_USE_HELPER_APP_NAME)
    if (existsSync(packagedApp)) {
      return { state: 'ready', appPath: packagedApp }
    }
  }

  // Resolve dev builds from the bundle dir (never process.cwd()), and omit them in packaged builds.
  const checkoutRoot = resolveDevCheckoutRoot(layout)
  if (!checkoutRoot) {
    return { state: 'missing', appPath: null }
  }
  const devApp = join(checkoutRoot, DEV_HELPER_REL)
  if (!existsSync(devApp)) {
    return { state: 'missing', appPath: null }
  }
  if (!existsSync(join(devApp, HELPER_EXECUTABLE_REL))) {
    return { state: 'missing', appPath: devApp }
  }
  if (isDevMacOSComputerUseAppStale(devApp, checkoutRoot)) {
    return { state: 'stale', appPath: devApp }
  }
  return { state: 'ready', appPath: devApp }
}

export function resolveMacOSComputerUseAppPath(): string | null {
  const inspection = inspectMacOSComputerUseApp()
  return inspection.state === 'ready' ? inspection.appPath : null
}

export function resolveMacOSComputerUseExecutablePath(): string | null {
  const appPath = resolveMacOSComputerUseAppPath()
  if (!appPath) {
    return null
  }
  const executablePath = join(appPath, HELPER_EXECUTABLE_REL)
  return existsSync(executablePath) ? executablePath : null
}
