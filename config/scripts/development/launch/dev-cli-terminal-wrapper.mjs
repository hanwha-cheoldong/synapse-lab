import { randomUUID } from 'node:crypto'
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'

function escapeWindowsBatchValue(value) {
  // Why: cmd.exe expands %NAME% even inside quotes, so literal path percent signs must be doubled.
  return value.replaceAll('%', '%%')
}

function isCurrentWrapper(wrapperPath, content, platform) {
  const stats = lstatSync(wrapperPath, { throwIfNoEntry: false })
  return Boolean(
    stats?.isFile() &&
    (platform === 'win32' || (stats.mode & 0o777) === 0o755) &&
    readFileSync(wrapperPath, 'utf8') === content
  )
}

// Why rename: CLI registration can leave a link to the installed launcher here; writing through it breaks that app's signature.
function replaceWrapper(wrapperPath, content, platform) {
  // Why: every orca-dev call lands here, and Windows can refuse concurrent renames onto one file.
  if (isCurrentWrapper(wrapperPath, content, platform)) {
    return
  }
  const tmpPath = `${wrapperPath}.${process.pid}.${randomUUID()}.tmp`
  try {
    writeFileSync(tmpPath, content, { encoding: 'utf8', flag: 'wx' })
    chmodSync(tmpPath, 0o755)
    renameSync(tmpPath, wrapperPath)
  } finally {
    rmSync(tmpPath, { force: true })
  }
}

export function prepareDevCliTerminalWrappers({
  repoRoot,
  userDataPath,
  electronExecutable,
  platform = process.platform
}) {
  const binDir = path.join(repoRoot, 'out', 'bin')
  const userDataBinDir = path.join(userDataPath, 'cli', 'bin')
  const cliPath = path.join(repoRoot, 'out', 'cli', 'index.js')
  mkdirSync(binDir, { recursive: true })
  mkdirSync(userDataBinDir, { recursive: true })

  if (platform === 'win32') {
    const wrapperContent = `@echo off\r\nset "ORCA_USER_DATA_PATH=${escapeWindowsBatchValue(userDataPath)}"\r\nset "ORCA_DEV_CLI_INVOCATION=1"\r\nset "ORCA_APP_EXECUTABLE=${escapeWindowsBatchValue(electronExecutable)}"\r\nset "ORCA_APP_EXECUTABLE_NEEDS_APP_ROOT=1"\r\nnode "${escapeWindowsBatchValue(cliPath)}" %*\r\n`
    for (const targetDir of [binDir, userDataBinDir]) {
      for (const commandName of ['orca-dev.cmd', 'orca.cmd']) {
        replaceWrapper(path.join(targetDir, commandName), wrapperContent, platform)
      }
    }
  } else {
    const wrapperContent = `#!/usr/bin/env bash\nexport ORCA_USER_DATA_PATH=${JSON.stringify(userDataPath)}\nexport ORCA_DEV_CLI_INVOCATION=1\nexport ORCA_APP_EXECUTABLE=${JSON.stringify(electronExecutable)}\nexport ORCA_APP_EXECUTABLE_NEEDS_APP_ROOT=1\nexec node ${JSON.stringify(cliPath)} "$@"\n`
    for (const targetDir of [binDir, userDataBinDir]) {
      for (const commandName of ['orca-dev', 'orca']) {
        replaceWrapper(path.join(targetDir, commandName), wrapperContent, platform)
      }
    }
  }

  return { binDir, userDataBinDir }
}
