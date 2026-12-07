import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  formatBumpMarker,
  isManualMajorOrMinorBump,
  resolveNextSynapseLabVersion,
  runPatchBump
} from './synapse-lab-patch-bump.mjs'

const tempDirs = []

function createTempGitRepo(initialVersion = '0.1.0', versionField = 'synapseLabVersion') {
  const dir = mkdtempSync(path.join(tmpdir(), 'synapse-lab-patch-bump-'))
  tempDirs.push(dir)

  mkdirSync(path.join(dir, 'src/shared'), { recursive: true })
  const pkgContent = JSON.stringify(
    { name: 'synapse-lab', version: '1.4.214', [versionField]: initialVersion },
    null,
    2
  )
  writeFileSync(path.join(dir, 'package.json'), `${pkgContent}\n`, 'utf8')
  writeFileSync(
    path.join(dir, 'src/shared/app-display-version.ts'),
    `export const SYNAPSE_LAB_VERSION = '${initialVersion}'\n`,
    'utf8'
  )

  execFileSync('git', ['init'], { cwd: dir })
  execFileSync('git', ['config', 'user.email', 'ci@example.com'], { cwd: dir })
  execFileSync('git', ['config', 'user.name', 'CI'], { cwd: dir })
  execFileSync('git', ['add', '.'], { cwd: dir })
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir })
  const baseSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim()

  return { dir, baseSha }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true })
  }
})

describe('synapse-lab patch bump', () => {
  it('increments patch version including multi-digit rollover', () => {
    expect(resolveNextSynapseLabVersion('0.1.0', '0.1.0')).toEqual({
      version: '0.1.1',
      bumped: true,
      reason: 'patch-bumped'
    })
    expect(resolveNextSynapseLabVersion('0.1.9', '0.1.9')).toEqual({
      version: '0.1.10',
      bumped: true,
      reason: 'patch-bumped'
    })
  })

  it('skips patch bump when major or minor was manually bumped starting at patch 0', () => {
    expect(isManualMajorOrMinorBump('0.1.5', '0.2.0')).toBe(true)
    expect(isManualMajorOrMinorBump('0.2.3', '1.0.0')).toBe(true)
    expect(isManualMajorOrMinorBump('0.1.5', '0.2.1')).toBe(false)

    expect(resolveNextSynapseLabVersion('0.2.0', '0.1.5')).toEqual({
      version: '0.2.0',
      bumped: false,
      reason: 'manual-major-minor-bump'
    })
    expect(resolveNextSynapseLabVersion('1.0.0', '0.2.3')).toEqual({
      version: '1.0.0',
      bumped: false,
      reason: 'manual-major-minor-bump'
    })
  })

  it('updates both package.json and app-display-version.ts and stays idempotent on rerun', () => {
    const { dir, baseSha } = createTempGitRepo('0.1.0')
    const first = runPatchBump({ repoRoot: dir, prNumber: '129', baseSha })
    expect(first).toMatchObject({
      version: '0.1.1',
      previousVersion: '0.1.0',
      bumped: true,
      pkgChanged: true,
      displayChanged: true
    })

    const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
    const display = readFileSync(path.join(dir, 'src/shared/app-display-version.ts'), 'utf8')
    expect(pkg.synapseLabVersion).toBe('0.1.1')
    expect(display).toContain("SYNAPSE_LAB_VERSION = '0.1.1'")

    execFileSync('git', ['add', '.'], { cwd: dir })
    execFileSync(
      'git',
      ['commit', '-m', `chore: bump synapseLabVersion to 0.1.1 ${formatBumpMarker('129')}`],
      { cwd: dir }
    )

    const rerun = runPatchBump({
      repoRoot: dir,
      prNumber: '129',
      baseSha,
      mergeSha: baseSha
    })
    expect(rerun).toMatchObject({
      version: '0.1.1',
      bumped: false,
      reason: 'already-bumped',
      pkgChanged: false,
      displayChanged: false
    })
  })

  it('uses explicit baseSha over mergeSha^1 for multi-commit rebase-and-merge PRs', () => {
    const { dir, baseSha } = createTempGitRepo('0.1.5', 'synapseLabVersion')

    writeFileSync(
      path.join(dir, 'package.json'),
      `${JSON.stringify({ name: 'synapse-lab', version: '1.4.214', synapseLabVersion: '0.2.0' }, null, 2)}\n`,
      'utf8'
    )
    writeFileSync(
      path.join(dir, 'src/shared/app-display-version.ts'),
      "export const SYNAPSE_LAB_VERSION = '0.2.0'\n",
      'utf8'
    )
    execFileSync('git', ['add', '.'], { cwd: dir })
    execFileSync('git', ['commit', '-m', 'chore: bump minor to 0.2.0'], { cwd: dir })

    writeFileSync(path.join(dir, 'README.md'), 'follow-up commit\n', 'utf8')
    execFileSync('git', ['add', 'README.md'], { cwd: dir })
    execFileSync('git', ['commit', '-m', 'docs: follow-up'], { cwd: dir })
    const rebasedHeadSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      encoding: 'utf8'
    }).trim()

    // mergeSha^1 has 0.2.0, so without baseSha it would look like no minor change and bump to 0.2.1.
    // With baseSha (pre-merge develop at 0.1.5), it detects the manual minor bump and keeps 0.2.0.
    const result = runPatchBump({
      repoRoot: dir,
      prNumber: '130',
      baseSha,
      mergeSha: rebasedHeadSha
    })
    expect(result).toMatchObject({
      version: '0.2.0',
      previousVersion: '0.2.0',
      bumped: false,
      reason: 'manual-major-minor-bump'
    })
  })
})
