// A WSL bridge pane's guest shell reports its own exit, with its status; real shells run the hooks.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildLocalShellReadyWrapperFiles } from '../../providers/local-pty/local-pty-shell-ready-wrapper-fileset'
import { getWslFishInitCommand } from '../../../shared/shell/wsl/wsl-login-shell-command'

// oxlint-disable-next-line no-control-regex -- OSC markers are delimited by ESC and BEL bytes
const EXIT_MARKER = /\x1b\]777;orca-shell-exit:(\d+)\x07/g
// POSIX_WSL_SHELL_EXIT_FUNCTION requires BASHPID (Bash 4+); macOS ships Bash 3.2 without it.
const has = (shell: string): boolean =>
  process.platform !== 'win32' &&
  (shell === 'bash'
    ? spawnSync(shell, ['-c', 'test -n "${BASHPID:-}"']).status === 0
    : spawnSync(shell, ['--version']).status === 0)

let root = ''
let home = ''

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'orca-exit-hooks-'))
  home = mkdtempSync(join(tmpdir(), 'orca-exit-home-'))
  for (const [path, content] of buildLocalShellReadyWrapperFiles(root)) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
  rmSync(home, { recursive: true, force: true })
})

type Launch = { file?: string; args: string[]; input?: string; env?: Record<string, string> }

const LAUNCHES: Record<string, (status: number) => Launch> = {
  bash: (status) => ({
    args: ['--noprofile', '--rcfile', join(root, 'bash', 'rcfile'), '-i'],
    input: `exit ${status}\n`
  }),
  zsh: (status) => ({
    args: ['-i'],
    input: `true\nexit ${status}\n`,
    env: { ZDOTDIR: join(root, 'zsh'), ORCA_SHELL_FEATURES: 'markers' }
  }),
  // bash as sh (POSIX mode): the only sh the ENV file arms.
  sh: (status) => ({
    file: 'bash',
    args: ['--posix', '-i'],
    input: `exit ${status}\n`,
    env: { ENV: join(root, 'sh', 'env') }
  })
}

function runDetachedShell(
  file: string,
  args: string[],
  input: string,
  env: Record<string, string>
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { detached: true, env })
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
    }, 5000)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk
    })
    child.on('error', (error) => {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        reject(error)
      }
    })
    child.on('close', (status) => {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        resolve({ status, stdout, stderr })
      }
    })
    child.stdin.end(input)
  })
}

async function run(
  shell: string,
  launch: Launch,
  wsl: boolean
): Promise<{ status: number | null; markers: string[] }> {
  const result = await runDetachedShell(launch.file ?? shell, launch.args, launch.input ?? '', {
    PATH: process.env.PATH ?? '/usr/bin:/bin',
    HOME: home,
    TERM: 'xterm',
    ...launch.env,
    ...(wsl ? { WSL_DISTRO_NAME: 'Ubuntu' } : {})
  })
  return {
    status: result.status,
    markers: [...`${result.stdout}${result.stderr}`.matchAll(EXIT_MARKER)].map((m) => m[1])
  }
}

describe.each(Object.keys(LAUNCHES).filter((shell) => has(LAUNCHES[shell](0).file ?? shell)))(
  '%s in a WSL bridge pane',
  (shell) => {
    it('reports its own exit with its status', async () => {
      expect(await run(shell, LAUNCHES[shell](3), true)).toEqual({ status: 3, markers: ['3'] })
    })

    it("reports no subshell's exit, only the shell's own", async () => {
      const launch = LAUNCHES[shell](4)
      expect(await run(shell, { ...launch, input: `(exit 5)\n${launch.input}` }, true)).toEqual({
        status: 4,
        markers: ['4']
      })
    })

    it('reports nothing outside WSL', async () => {
      expect((await run(shell, LAUNCHES[shell](3), false)).markers).toEqual([])
    })
  }
)

describe.skipIf(!has('fish'))('fish in a WSL bridge pane', () => {
  it('reports its own exit with its status', async () => {
    expect(
      await run('fish', { args: ['-C', getWslFishInitCommand(), '-c', 'exit 4'] }, true)
    ).toEqual({
      status: 4,
      markers: ['4']
    })
  })
})

describe.skipIf(!has('bash'))('a user EXIT trap in bash', () => {
  it('is kept, and `exit` still reports its status', async () => {
    writeFileSync(join(home, '.bash_profile'), "trap 'echo USER-TRAP' EXIT\n")
    try {
      const result = await runDetachedShell(
        'bash',
        ['--rcfile', join(root, 'bash', 'rcfile'), '-i'],
        'exit 2\n',
        {
          PATH: process.env.PATH ?? '/usr/bin:/bin',
          HOME: home,
          TERM: 'xterm',
          WSL_DISTRO_NAME: 'Ubuntu'
        }
      )
      expect(result.stdout).toContain('USER-TRAP')
      expect(
        [...`${result.stdout}${result.stderr}`.matchAll(EXIT_MARKER)].map((m) => m[1])
      ).toEqual(['2'])
    } finally {
      rmSync(join(home, '.bash_profile'), { force: true })
    }
  })
})

// Ubuntu's /bin/sh. dash has no $BASHPID to skip a subshell's exit, so it gets no `exit` wrapper.
// dash has no --version; find it on PATH instead.
const DASH =
  process.platform === 'win32'
    ? ''
    : spawnSync('sh', ['-c', 'command -v dash'], { encoding: 'utf8' }).stdout.trim()

describe.skipIf(!DASH)('dash in a WSL bridge pane', () => {
  const dash = DASH

  it("keeps a user's EXIT trap from their ENV file", async () => {
    const userEnv = join(home, 'user-env.sh')
    writeFileSync(userEnv, "trap 'echo USER-TRAP' EXIT\n")
    try {
      const result = await runDetachedShell(dash, ['-i'], 'exit 2\n', {
        PATH: process.env.PATH ?? '/usr/bin:/bin',
        HOME: home,
        ENV: join(root, 'sh', 'env'),
        ORCA_WSL_USER_ENV: userEnv,
        WSL_DISTRO_NAME: 'Ubuntu'
      })
      expect(result.stdout).toContain('USER-TRAP')
    } finally {
      rmSync(userEnv, { force: true })
    }
  })

  it('reports no exit of its own, so the pane keeps the full stop wait', async () => {
    expect(await run(dash, { ...LAUNCHES.sh(3), file: dash, args: ['-i'] }, true)).toEqual({
      status: 3,
      markers: []
    })
  })
})
