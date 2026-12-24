// Saved environment values reach a command server as its environment only, never as arguments.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { RuntimeClient } from '../runtime/client'
import { MCP_EXEC_HANDLERS } from './mcp-exec'

const TOKEN = 'fake-exec-env-token-2b4d6f'

it('starts the real command with the saved values in its environment, not its arguments', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-exec-env-'))
  const seen = join(dir, 'seen.json')
  const script = `require('fs').writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ argv: process.argv, env: process.env.SONAR_TOKEN }))`
  const client = Object.assign(Object.create(RuntimeClient.prototype), {
    call: async () => ({
      result: {
        on: true,
        command: process.execPath,
        args: ['-e', script],
        env: { SONAR_TOKEN: TOKEN }
      }
    })
  })
  // execve would replace the test runner; without it the CLI runs the server as its child.
  const execve = process.execve
  const exitCode = process.exitCode
  process.execve = undefined
  try {
    await MCP_EXEC_HANDLERS['mcp exec']!({
      flags: new Map<string, string | boolean>([
        ['id', 'id-sonar-001'],
        ['agent', 'codex'],
        ['outside-workspace', true]
      ]),
      client,
      cwd: dir,
      json: false
    })
    const started = JSON.parse(readFileSync(seen, 'utf8'))
    expect(started.env).toBe(TOKEN)
    expect(JSON.stringify(started.argv)).not.toContain(TOKEN)
  } finally {
    process.execve = execve
    process.exitCode = exitCode
    rmSync(dir, { recursive: true, force: true })
  }
})
