import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it } from 'vitest'
import { isRecord } from '../../shared/validation/record'
import { isFromAgentProcess, parseCallerChains } from './chat-secret-caller-proof'

const agent = { pid: 100, processStartTimeMs: 10_000 }

it('admits only connections whose every holder descends from the chat’s agent', () => {
  const from = (out: string, over = agent) => isFromAgentProcess(parseCallerChains(out), [over])
  expect(from('900:50 100:10 2:1\n')).toBe(true)
  expect(from('900:50 200:10 2:1\n')).toBe(false)
  expect(from('900:50 100:10\n901:51 2:1\n')).toBe(false)
  // The agent's pid, reused by a later process.
  expect(from('900:50 100:99\n')).toBe(false)
  expect(from('')).toBe(false)
  expect(
    isFromAgentProcess([[{ pid: 100, startSec: 10 }]], [{ ...agent, processStartTimeMs: null }])
  ).toBe(false)
})

// The real helper, on the one platform keys are enabled on.
it.skipIf(process.platform !== 'darwin')(
  'reads the parents of the process at the other end of a socket',
  async () => {
    const run = promisify(execFile)
    const dir = await mkdtemp(join(tmpdir(), 'peer-'))
    const helper = join(dir, 'orca-socket-owner')
    await run('swiftc', ['native/socket-owner-macos/main.swift', '-o', helper])
    const path = join(dir, 's')
    const server = createServer()
    const chains = new Promise<string>((done, fail) => {
      server.once('connection', (socket) => {
        const handle: unknown = Reflect.get(socket, '_handle')
        const fd = String(isRecord(handle) ? handle.fd : -1)
        run(helper, ['--unix-peer', String(process.pid), fd])
          .then(({ stdout }) => done(stdout), fail)
          .finally(() => socket.destroy())
      })
    })
    await new Promise<void>((done) => server.listen(path, done))
    const client = execFile(process.execPath, [
      '-e',
      `require('net').connect(${JSON.stringify(path)}).on('close', () => process.exit(0))`
    ])
    try {
      const [chain] = parseCallerChains(await chains)
      expect(chain.slice(0, 2).map((stamp) => stamp.pid)).toEqual([client.pid, process.pid])
    } finally {
      client.kill()
      server.close()
      await rm(dir, { recursive: true, force: true })
    }
  },
  120_000
)
