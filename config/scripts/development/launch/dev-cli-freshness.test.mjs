import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ensureDevCliFresh, isDevCliFresh } from './dev-cli-freshness.mjs'

const roots = []

function createTempRepo() {
  const root = mkdtempSync(path.join(tmpdir(), 'dev-cli-freshness-'))
  roots.push(root)
  mkdirSync(path.join(root, 'config'), { recursive: true })
  mkdirSync(path.join(root, 'src', 'cli', 'runtime'), { recursive: true })
  mkdirSync(path.join(root, 'src', 'shared', 'agent-session'), { recursive: true })
  mkdirSync(path.join(root, 'src', 'main', 'mcp-servers', 'agent-files'), { recursive: true })
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ name: 'synapse-lab', version: '1.0.0', bin: { orca: './out/cli/index.js' } })
  )
  writeFileSync(path.join(root, 'config', 'tsconfig.cli.json'), '{}')
  writeFileSync(path.join(root, 'config', 'tsconfig.build.cli.json'), '{}')
  writeFileSync(path.join(root, 'src', 'cli', 'index.ts'), 'console.log("cli")\n')
  writeFileSync(
    path.join(root, 'src', 'cli', 'runtime', 'session-tool-caller.ts'),
    'export const v = 1\n'
  )
  writeFileSync(
    path.join(root, 'src', 'shared', 'agent-session', 'caller-env.ts'),
    'export const env = 1\n'
  )
  writeFileSync(
    path.join(root, 'src', 'main', 'mcp-servers', 'agent-files', 'mcp-connect-bridge.ts'),
    'export const bridge = 1\n'
  )
  return root
}

function emitFakeCliBuild(root) {
  mkdirSync(path.join(root, 'out', 'cli', 'runtime'), { recursive: true })
  mkdirSync(path.join(root, 'out', 'shared', 'agent-session'), { recursive: true })
  writeFileSync(path.join(root, 'out', 'cli', 'index.js'), '#!/usr/bin/env node\nconsole.log(1)\n')
  writeFileSync(path.join(root, 'out', 'cli', 'runtime', 'session-tool-caller.js'), 'exports.v=1\n')
  writeFileSync(
    path.join(root, 'out', 'shared', 'agent-session', 'caller-env.js'),
    'exports.env=1\n'
  )
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('dev CLI freshness', () => {
  it('rebuilds when output is missing, skips when fresh, and rebuilds when CLI or shared sources change', async () => {
    const root = createTempRepo()
    let buildCount = 0
    const build = async ({ root: repoRoot }) => {
      buildCount += 1
      emitFakeCliBuild(repoRoot)
    }

    const first = await ensureDevCliFresh({
      repoRoot: root,
      build,
      resolveCommit: () => undefined,
      log: () => {}
    })
    expect(first).toEqual({ rebuilt: true })
    expect(buildCount).toBe(1)
    expect(JSON.parse(readFileSync(path.join(root, 'out', 'package.json'), 'utf8')).type).toBe(
      'commonjs'
    )

    const second = await ensureDevCliFresh({
      repoRoot: root,
      build,
      resolveCommit: () => undefined,
      log: () => {}
    })
    expect(second).toEqual({ rebuilt: false })
    expect(buildCount).toBe(1)

    // Excluded test and bot-eval changes must not trigger a CLI rebuild.
    writeFileSync(path.join(root, 'src', 'cli', 'index.test.ts'), 'export {}\n')
    mkdirSync(path.join(root, 'src', 'cli', 'bot-automation-eval'), { recursive: true })
    writeFileSync(path.join(root, 'src', 'cli', 'bot-automation-eval', 'harness.ts'), 'export {}\n')
    expect(isDevCliFresh(root)).toBe(true)

    // Modifying shared source invalidates freshness and triggers rebuild.
    writeFileSync(
      path.join(root, 'src', 'shared', 'agent-session', 'caller-env.ts'),
      'export const env = 2\n'
    )
    const third = await ensureDevCliFresh({
      repoRoot: root,
      build,
      resolveCommit: () => undefined,
      log: () => {}
    })
    expect(third).toEqual({ rebuilt: true })
    expect(buildCount).toBe(2)

    // Modifying a CLI-imported src/main module invalidates freshness and triggers rebuild.
    writeFileSync(
      path.join(root, 'src', 'main', 'mcp-servers', 'agent-files', 'mcp-connect-bridge.ts'),
      'export const bridge = 2\n'
    )
    const fourth = await ensureDevCliFresh({
      repoRoot: root,
      build,
      resolveCommit: () => undefined,
      log: () => {}
    })
    expect(fourth).toEqual({ rebuilt: true })
    expect(buildCount).toBe(3)

    // Removing out/shared invalidates freshness even when out/cli/index.js and snapshot exist.
    rmSync(path.join(root, 'out', 'shared'), { recursive: true, force: true })
    expect(isDevCliFresh(root)).toBe(false)
  })

  it('adopts an existing newer standalone build without rebuilding, and rejects an older one', () => {
    const root = createTempRepo()
    const past = new Date(Date.now() - 60_000)
    const inputPath = path.join(root, 'src', 'cli', 'index.ts')
    utimesSync(inputPath, past, past)
    for (const rel of [
      'package.json',
      path.join('config', 'tsconfig.cli.json'),
      path.join('config', 'tsconfig.build.cli.json'),
      path.join('src', 'cli', 'runtime', 'session-tool-caller.ts'),
      path.join('src', 'shared', 'agent-session', 'caller-env.ts'),
      path.join('src', 'main', 'mcp-servers', 'agent-files', 'mcp-connect-bridge.ts')
    ]) {
      utimesSync(path.join(root, rel), past, past)
    }

    emitFakeCliBuild(root)
    writeFileSync(
      path.join(root, 'out', 'package.json'),
      JSON.stringify({ name: 'orca-compiled-output', type: 'commonjs', private: true })
    )
    expect(isDevCliFresh(root)).toBe(true)

    // Make input newer than output and remove snapshot to simulate stale pre-existing build.
    rmSync(path.join(root, 'out', 'cli', '.orca-dev-cli-inputs.json'), { force: true })
    const future = new Date(Date.now() + 60_000)
    utimesSync(inputPath, future, future)
    expect(isDevCliFresh(root)).toBe(false)
  })
})
