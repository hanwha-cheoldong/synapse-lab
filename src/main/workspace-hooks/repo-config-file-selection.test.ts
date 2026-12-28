// synapse-lab.yaml/orca.yaml selection decides which repo commands are shown, approved and run, so every
// read path is checked against real files and real Git.
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Repo } from '../../shared/repository/repo-types'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import { createHostEnvironmentDoctorDeps } from '../environment-doctor/environment-doctor-host'
import { checkSetup } from '../environment-doctor/environment-doctor-setup'
import { RuntimeRepositoryHooksCommands } from '../runtime/repositories/runtime-repository-hooks-commands'
import { prepareRuntimeLocalWorktreeSetup } from '../runtime/workspaces/creation/runtime-local-worktree-setup'
import { readCreateSourceSetupHooks } from './create-source-setup-hooks'
import type { RemoteTrackingBaseProbes as CreateSourceSetupHooksRuntime } from '../workspaces/creation/local-worktree-create-base'
import { hashOrcaHookTrustContent } from './created-worktree-setup-trust'
import { loadHooks, runHook } from './hooks'
import { readIssueCommand } from './issue-command-file'
import { describeUnusableRepoConfig } from './repo-config-read'
import { inspectWorkspaceHooks } from './workspace-hook-inspection'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function config(label: string): string {
  return `scripts:
  setup: echo setup-${label}
  archive: echo archive-${label}
issueCommand: issue-${label}
defaultTabs:
  - title: Tab
    command: echo tab-${label}
environmentRecipes:
  - id: recipe-${label}
    name: Recipe ${label}
    create: echo create-${label}
    destroy: none
worktree:
  sharedDirectories:
    - cache-${label}
`
}

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
    cwd,
    stdio: 'pipe'
  })
}

function makeDir(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'repo-config-'))
  roots.push(root)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(root, name), content)
  }
  return root
}

function makeGitRepo(files: Record<string, string>): string {
  const root = makeDir(files)
  git(root, 'init', '-q', '-b', 'main')
  git(root, 'add', '-A')
  git(root, 'commit', '-q', '--allow-empty', '-m', 'init')
  return root
}

function repoAt(path: string): Repo {
  return {
    id: 'repo-1',
    path,
    displayName: 'temp',
    badgeColor: '#000000',
    addedAt: 0,
    kind: 'git'
  }
}

const noRemoteRuntime: CreateSourceSetupHooksRuntime = {
  resolveRemoteTrackingBase: async () => null,
  hasRemoteTrackingRef: async () => false,
  getOrStartRemoteTrackingBaseRefresh: async () => ({ ok: true })
}

async function readAtBranch(root: string, branch: string) {
  return readCreateSourceSetupHooks({
    repo: repoAt(root),
    source: { kind: 'base', baseBranch: branch },
    runtime: noRemoteRuntime,
    gitOptions: {}
  })
}

/** The repo.hooks reply as a client gets it for a repo this host serves. */
async function serve(commands: RuntimeRepositoryHooksCommands) {
  const reply = await commands.getRepoHooks('repo-1')
  if (!('setupTrust' in reply)) {
    throw new Error('expected a served repo.hooks reply')
  }
  return reply
}

async function everyPath(root: string) {
  const commands = new RuntimeRepositoryHooksCommands({
    resolveRepo: async () => repoAt(root),
    readCreateSourceHooks: async () => undefined
  })
  const served = await serve(commands)
  const checked = await commands.checkRepoHooks('repo-1')
  const doctor = await checkSetup(createHostEnvironmentDoctorDeps(), {
    root,
    runSetup: false,
    checkout: { kind: 'not-checkout' },
    impliesInstall: true,
    readRepoFile: (name) => createHostEnvironmentDoctorDeps().readFile(join(root, name))
  })
  return {
    worktree: loadHooks(root),
    inspected: await inspectWorkspaceHooks(repoAt(root)),
    gitRef: await readAtBranch(root, 'main'),
    served,
    checked,
    doctor: doctor[0]!
  }
}

describe('repo config file selection', () => {
  it.each<[string, Record<string, string>, string, string]>([
    ['only orca.yaml', { 'orca.yaml': config('orca') }, 'orca.yaml', 'orca'],
    [
      'only synapse-lab.yaml',
      { 'synapse-lab.yaml': config('synapse') },
      'synapse-lab.yaml',
      'synapse'
    ],
    [
      'synapse-lab.yaml and orca.yaml',
      { 'synapse-lab.yaml': config('synapse'), 'orca.yaml': config('orca') },
      'synapse-lab.yaml',
      'synapse'
    ]
  ])('applies one whole file on every read path: %s', async (_name, files, fileName, label) => {
    const root = makeGitRepo(files)
    const paths = await everyPath(root)

    for (const hooks of [paths.worktree, paths.inspected.hooks, paths.gitRef?.hooks]) {
      expect(hooks).toMatchObject({
        configFileName: fileName,
        scripts: { setup: `echo setup-${label}`, archive: `echo archive-${label}` },
        issueCommand: `issue-${label}`,
        defaultTabs: [{ command: `echo tab-${label}` }],
        environmentRecipes: [{ id: `recipe-${label}` }],
        worktree: { sharedDirectories: [`cache-${label}`] }
      })
    }
    expect(paths.checked.hooks).toEqual(paths.worktree)
    expect(paths.served).toMatchObject({
      // The wire identifier shipped clients compare never changes.
      source: 'orca.yaml',
      configFileName: fileName,
      setupTrust: { configFileName: fileName },
      archiveTrust: { configFileName: fileName, scriptContent: `echo archive-${label}` }
    })
    expect(paths.served.setupTrust?.scriptContent).toContain(`echo setup-${label}`)
    expect(paths.doctor.message).toContain('Setup script is configured')
    expect(readIssueCommand(root)).toMatchObject({
      sharedContent: `issue-${label}`,
      sharedFileName: fileName
    })
    await expect(runHook('setup', root, repoAt(root), root)).resolves.toMatchObject({
      success: true,
      output: `setup-${label}`
    })
  })

  const broken: [string, (root: string) => void][] = [
    ['empty', (root) => writeFileSync(join(root, 'synapse-lab.yaml'), '')],
    ['invalid YAML', (root) => writeFileSync(join(root, 'synapse-lab.yaml'), 'scripts: [unclosed')],
    ['a directory', (root) => mkdirSync(join(root, 'synapse-lab.yaml'))],
    ['a dangling symlink', (root) => symlinkSync('missing.yaml', join(root, 'synapse-lab.yaml'))],
    ['a symlink loop', (root) => symlinkSync('synapse-lab.yaml', join(root, 'synapse-lab.yaml'))],
    ...(process.platform === 'win32' || process.getuid?.() === 0
      ? []
      : ([
          [
            'unreadable',
            (root) => {
              writeFileSync(join(root, 'synapse-lab.yaml'), config('synapse'))
              chmodSync(join(root, 'synapse-lab.yaml'), 0o000)
            }
          ]
        ] satisfies [string, (root: string) => void][]))
  ]

  it.each(broken)(
    'never falls back to orca.yaml when synapse-lab.yaml is %s',
    async (_name, breakFile) => {
      const root = makeDir({ 'orca.yaml': config('orca') })
      breakFile(root)
      const commands = new RuntimeRepositoryHooksCommands({
        resolveRepo: async () => repoAt(root),
        readCreateSourceHooks: async () => undefined
      })

      expect(loadHooks(root)).toBeNull()
      await expect(inspectWorkspaceHooks(repoAt(root))).resolves.toMatchObject({
        hasHooks: true,
        hooks: null,
        configFileName: 'synapse-lab.yaml'
      })
      const served = await serve(commands)
      expect(served).toMatchObject({ hooks: null, configFileName: 'synapse-lab.yaml' })
      expect([served.setupTrust, served.archiveTrust, served.setupConfig]).toEqual([
        undefined,
        null,
        null
      ])
      expect(readIssueCommand(root).source).toBe('none')
      await expect(runHook('setup', root, repoAt(root), root)).resolves.toEqual({
        success: true,
        output: ''
      })
      const [doctor] = await checkSetup(createHostEnvironmentDoctorDeps(), {
        root,
        runSetup: false,
        checkout: { kind: 'not-checkout' },
        impliesInstall: false,
        readRepoFile: (name) => createHostEnvironmentDoctorDeps().readFile(join(root, name))
      })
      expect(doctor).toMatchObject({ status: 'fail' })
      expect(doctor!.message).toContain('synapse-lab.yaml')
      await expect(describeUnusableRepoConfig(root)).resolves.toContain('orca.yaml is not used')
    }
  )

  it('keeps the file name a git ref selected when it has to read the checkout', async () => {
    const root = makeGitRepo({ 'orca.yaml': config('orca') })
    git(root, 'checkout', '-q', '-b', 'linked')
    symlinkSync('elsewhere.yaml', join(root, 'synapse-lab.yaml'))
    git(root, 'add', '-A')
    git(root, 'commit', '-q', '-m', 'link')
    git(root, 'checkout', '-q', 'main')

    // The checkout has only orca.yaml, which the ref never selected.
    await expect(readAtBranch(root, 'linked')).resolves.toEqual({ hooks: null })

    writeFileSync(join(root, 'synapse-lab.yaml'), config('synapse'))
    await expect(readAtBranch(root, 'linked')).resolves.toMatchObject({
      hooks: { configFileName: 'synapse-lab.yaml', scripts: { setup: 'echo setup-synapse' } }
    })
  })

  it('does not fall back when the ref has an invalid synapse-lab.yaml', async () => {
    const root = makeGitRepo({ 'synapse-lab.yaml': '', 'orca.yaml': config('orca') })
    await expect(readAtBranch(root, 'main')).resolves.toEqual({ hooks: null })
  })

  it('keeps an approval across a file switch with the same commands', () => {
    const before = makeDir({ 'orca.yaml': config('same') })
    const after = makeDir({ 'synapse-lab.yaml': config('same') })
    const trust = (root: string) => {
      const hooks = loadHooks(root)!
      return hashOrcaHookTrustContent(
        [hooks.scripts.setup, `# defaultTabs[1] Tab\n${hooks.defaultTabs![0]!.command}`].join(
          '\n\n'
        )
      )
    }
    expect(trust(after)).toBe(trust(before))
  })

  it('does not run commands the prompt never showed when the new worktree selects another file', async () => {
    const primary = makeGitRepo({ 'orca.yaml': config('orca') })
    const commands = new RuntimeRepositoryHooksCommands({
      resolveRepo: async () => repoAt(primary),
      readCreateSourceHooks: async () => undefined
    })
    const approvedSetupHash = (await serve(commands)).setupTrust!.contentHash
    const prepare = (worktreePath: string) =>
      prepareRuntimeLocalWorktreeSetup({
        request: { setupDecision: 'run', approvedSetupHash },
        repo: repoAt(primary),
        worktreePath,
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: only the runner shell is read, and its default applies.
        settings: {} as GlobalSettings,
        runtimeTarget: undefined,
        shouldUseSetupRunner: true
      })

    /** A new branch's linked worktree, as a create makes it. */
    const worktreeWith = (branch: string, files: Record<string, string>): string => {
      const path = join(makeDir(), branch)
      git(primary, 'worktree', 'add', '-q', '-b', branch, path)
      rmSync(join(path, 'orca.yaml'))
      for (const [name, content] of Object.entries(files)) {
        writeFileSync(join(path, name), content)
      }
      return path
    }

    // Same commands under the new name: the approval still covers them.
    const allowed = await prepare(worktreeWith('same', { 'synapse-lab.yaml': config('orca') }))
    expect(allowed.setupTrustMismatch).toBeUndefined()
    expect(allowed.setup).toBeDefined()

    const different = worktreeWith('different', {
      'synapse-lab.yaml': config('synapse'),
      'orca.yaml': config('orca')
    })
    const skipped = await prepare(different)
    expect(skipped.setupTrustMismatch).toMatchObject({ configFileName: 'synapse-lab.yaml' })
    expect(skipped.setup).toBeUndefined()
    expect(skipped.defaultTabs).toBeUndefined()

    const nothing = await prepare(
      worktreeWith('unusable', { 'synapse-lab.yaml': '', 'orca.yaml': config('orca') })
    )
    expect(nothing.setup).toBeUndefined()
    expect(nothing.defaultTabs).toBeUndefined()
    expect(nothing.warning).toContain('synapse-lab.yaml')
  })
})
