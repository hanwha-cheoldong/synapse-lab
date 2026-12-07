import { execFileSync } from 'node:child_process'
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ensureWorkspaceIgnores } from './ensure-workspace-ignores'

const tempRoots: string[] = []

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('ensureWorkspaceIgnores', () => {
  it('detects monorepo stacks, never overwrites existing files/symlinks, and keeps git worktree status clean', async () => {
    const root = await makeTempDir('orca-ignores-git-')
    const repoDir = join(root, 'repo')
    const worktreeDir = join(root, 'wt-feature')
    await mkdir(join(repoDir, 'mobile'), { recursive: true })
    await writeFile(join(repoDir, 'package.json'), '{"name":"root"}\n', 'utf8')
    await writeFile(join(repoDir, 'mobile', 'Podfile'), 'platform :ios\n', 'utf8')
    await writeFile(join(repoDir, 'mobile', 'build.gradle.kts'), '// gradle\n', 'utf8')

    execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir })
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repoDir })
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoDir })
    execFileSync('git', ['add', '.'], { cwd: repoDir })
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir })
    execFileSync('git', ['worktree', 'add', '-b', 'feat/x', worktreeDir], { cwd: repoDir })

    // Pre-existing .claudeignore file and .cursorignore symlink must remain untouched.
    await writeFile(join(worktreeDir, '.claudeignore'), '# custom\n', 'utf8')
    const linkTarget = join(root, 'shared-cursorignore')
    await writeFile(linkTarget, '# symlinked\n', 'utf8')
    await symlink(linkTarget, join(worktreeDir, '.cursorignore'))

    const result = await ensureWorkspaceIgnores(worktreeDir)
    expect(result.created).toEqual(['.antigravityignore'])
    expect(result.excluded).toEqual(['.antigravityignore'])

    const generated = await readFile(join(worktreeDir, '.antigravityignore'), 'utf8')
    expect(generated).toContain('*.log')
    expect(generated).toContain('node_modules/')
    expect(generated).toContain('.gradle/')
    expect(generated).toContain('DerivedData/')

    expect(await readFile(join(worktreeDir, '.claudeignore'), 'utf8')).toBe('# custom\n')
    expect((await lstat(join(worktreeDir, '.cursorignore'))).isSymbolicLink()).toBe(true)

    const status = execFileSync('git', ['status', '--short'], {
      cwd: worktreeDir,
      encoding: 'utf8'
    }).trim()
    expect(status).toBe('?? .claudeignore\n?? .cursorignore')

    const commonExclude = await readFile(join(repoDir, '.git', 'info', 'exclude'), 'utf8')
    expect(commonExclude).toContain('/.antigravityignore')
  })

  it('creates all three ignore files in folder workspaces without .git and skips homedir', async () => {
    const folder = await makeTempDir('orca-ignores-folder-')
    await writeFile(join(folder, 'package.json'), '{}\n', 'utf8')

    const folderResult = await ensureWorkspaceIgnores(folder)
    expect(folderResult.created).toEqual(['.antigravityignore', '.claudeignore', '.cursorignore'])
    expect(folderResult.excluded).toEqual([])

    const homeResult = await ensureWorkspaceIgnores(homedir())
    expect(homeResult).toEqual({ created: [], excluded: [] })
  })
})
