// The offline doctor must read the same repo config file the app does, and never skip a broken one.
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RuntimeClient } from '../runtime/client'
import { VM_HANDLERS } from './vm'

const roots: string[] = []
afterEach(() => {
  vi.restoreAllMocks()
  process.exitCode = 0
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function config(label: string): string {
  return `environmentRecipes:
  - id: recipe-${label}
    name: Recipe
    create: echo create
    destroy: none
`
}

function makeDir(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'vm-repo-config-'))
  roots.push(root)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(root, name), content)
  }
  return root
}

async function doctor(root: string, recipeId: string) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  await VM_HANDLERS['vm recipe doctor']!({
    flags: new Map([['recipe-id', recipeId]]),
    cwd: root,
    json: true,
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the offline doctor reads only flags, cwd and json.
    client: {} as RuntimeClient
  })
  const report: { ok: boolean; checks: { message: string }[] } = JSON.parse(
    String(log.mock.calls[0]![0])
  )
  log.mockRestore()
  return report
}

describe('vm recipe doctor repo config file', () => {
  it.each<[string, Record<string, string>, string, string]>([
    ['only orca.yaml', { 'orca.yaml': config('orca') }, 'orca.yaml', 'orca'],
    [
      'only synapse-lab.yaml',
      { 'synapse-lab.yaml': config('synapse') },
      'synapse-lab.yaml',
      'synapse'
    ],
    [
      'both',
      { 'synapse-lab.yaml': config('synapse'), 'orca.yaml': config('orca') },
      'synapse-lab.yaml',
      'synapse'
    ]
  ])('reads one whole file: %s', async (_name, files, fileName, label) => {
    const report = await doctor(makeDir(files), `recipe-${label}`)
    expect(report.checks[0]!.message).toBe(`${fileName} parsed successfully.`)
  })

  it.each<[string, (root: string) => void]>([
    ['empty', (root) => writeFileSync(join(root, 'synapse-lab.yaml'), '')],
    ['a dangling symlink', (root) => symlinkSync('missing.yaml', join(root, 'synapse-lab.yaml'))]
  ])('never falls back when synapse-lab.yaml is %s', async (_name, breakFile) => {
    const root = makeDir({ 'orca.yaml': config('orca') })
    breakFile(root)
    const report = await doctor(root, 'recipe-orca')
    expect(report.ok).toBe(false)
    expect(report.checks[0]!.message).toContain('synapse-lab.yaml')
  })
})
