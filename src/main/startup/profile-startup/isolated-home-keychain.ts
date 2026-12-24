import { realpathSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

type IsolatedHomeInput = {
  isPackaged: boolean
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  accountHome?: string
}

function canonicalPath(candidate: string): string {
  try {
    return realpathSync.native(candidate)
  } catch {
    return path.resolve(candidate)
  }
}

/** The temporary HOME an unpackaged macOS app was launched with, or null on a normal or packaged run. */
export function getIsolatedDevHome({
  isPackaged,
  platform = process.platform,
  env = process.env,
  // userInfo reads the user database, so a HOME override cannot change it.
  accountHome = os.userInfo().homedir
}: IsolatedHomeInput): string | null {
  if (isPackaged || platform !== 'darwin' || !env.HOME) {
    return null
  }
  return canonicalPath(env.HOME) === canonicalPath(accountHome) ? null : env.HOME
}

/** Applies the mock keychain to an isolated run and returns its appData directory, else null. */
export function applyIsolatedHomeKeychain(
  app: { commandLine: { appendSwitch: (name: string) => void } },
  isDev: boolean
): string | null {
  const home = getIsolatedDevHome({ isPackaged: !isDev })
  if (!home) {
    return null
  }
  // A temporary HOME has no login keychain; touching it raises a system dialog (-25307).
  app.commandLine.appendSwitch('use-mock-keychain')
  // macOS resolves appData from the user database, ignoring a temporary HOME.
  return path.join(home, 'Library', 'Application Support')
}
