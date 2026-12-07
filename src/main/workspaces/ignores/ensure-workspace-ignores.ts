import { appendFile, lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  LOCAL_EXECUTION_HOST_ID,
  parseExecutionHostId,
  type ExecutionHostId
} from '../../../shared/execution-host/execution-host'
import { normalizeRuntimePathForComparison } from '../../../shared/file-access/cross-platform-path'
import { errnoCodeOrUnknown } from '../../../shared/errors/errno-code'
import { resolveGitCommonDirectory } from '../../../shared/git/metadata/git-common-directory'
import {
  buildIgnoreFileContent,
  detectWorkspaceStacksFromEntries,
  STACK_SCAN_SKIP_DIRS,
  WORKSPACE_IGNORE_FILES,
  type WorkspaceIgnoreFileName
} from '../../../shared/workspace-ignores/workspace-ignore-templates'
import { gitExecFileAsync } from '../../git/command-runner/git-exec-file'
import {
  gitOptionsForWorktree,
  type GitRuntimeOptions
} from '../../git/command-runner/git-runtime-options'
import { checkIgnoredPaths } from '../../git/source-control/ignores/check-ignored-paths'

export type EnsureWorkspaceIgnoresResult = {
  created: WorkspaceIgnoreFileName[]
  excluded: WorkspaceIgnoreFileName[]
}

function isProtectedRootPath(workspacePath: string): boolean {
  const normalized = normalizeRuntimePathForComparison(workspacePath).toLowerCase()
  const home = normalizeRuntimePathForComparison(homedir()).toLowerCase()
  if (normalized === home) {
    return true
  }
  const defaultBotsRoot = normalizeRuntimePathForComparison(
    join(homedir(), '.orca', 'bots')
  ).toLowerCase()
  return normalized === defaultBotsRoot || normalized.startsWith(`${defaultBotsRoot}/`)
}

async function detectWorkspaceStacks(workspacePath: string) {
  const rootDirents = await readdir(workspacePath, { withFileTypes: true }).catch(() => [])
  const rootEntries = rootDirents.map((entry) => entry.name)
  const subDirNames = rootDirents
    .filter(
      (entry) =>
        entry.isDirectory() && !entry.name.startsWith('.') && !STACK_SCAN_SKIP_DIRS.has(entry.name)
    )
    .map((entry) => entry.name)

  const emptySubEntries: string[] = []
  const subEntries = await Promise.all(
    subDirNames.map((dirName) => readdir(join(workspacePath, dirName)).catch(() => emptySubEntries))
  )
  return detectWorkspaceStacksFromEntries(rootEntries, subEntries)
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await lstat(targetPath)
    return true
  } catch (error) {
    return errnoCodeOrUnknown(error) !== 'ENOENT'
  }
}

async function listTrackedFiles(
  workspacePath: string,
  candidates: readonly WorkspaceIgnoreFileName[],
  gitOptions: GitRuntimeOptions
): Promise<Set<string>> {
  if (candidates.length === 0) {
    return new Set()
  }
  try {
    const { stdout } = await gitExecFileAsync(['ls-files', '-z', '--', ...candidates], {
      ...gitOptionsForWorktree(workspacePath, gitOptions)
    })
    return new Set(stdout.split('\0').filter(Boolean))
  } catch {
    return new Set()
  }
}

async function appendToGitCommonExclude(
  commonDir: string,
  files: readonly WorkspaceIgnoreFileName[]
): Promise<WorkspaceIgnoreFileName[]> {
  if (files.length === 0) {
    return []
  }
  const infoDir = join(commonDir, 'info')
  await mkdir(infoDir, { recursive: true })
  const excludePath = join(infoDir, 'exclude')

  let existingContent = ''
  try {
    existingContent = await readFile(excludePath, 'utf8')
  } catch (error) {
    if (errnoCodeOrUnknown(error) !== 'ENOENT') {
      throw error
    }
  }

  const existingLines = new Set(
    existingContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'))
  )

  const toAppend = files.filter(
    (file) => !existingLines.has(file) && !existingLines.has(`/${file}`)
  )
  if (toAppend.length === 0) {
    return []
  }

  const eol = existingContent.includes('\r\n') ? '\r\n' : '\n'
  const needsLeadingNewline = existingContent.length > 0 && !existingContent.endsWith('\n')
  const payload = `${needsLeadingNewline ? eol : ''}${toAppend.map((file) => `/${file}`).join(eol)}${eol}`
  await appendFile(excludePath, payload, 'utf8')
  return toAppend
}

/** Creates missing stack-specific ignore files in `workspacePath` and keeps git status clean via common `info/exclude`. */
export async function ensureWorkspaceIgnores(
  workspacePath: string,
  options: {
    executionHostId?: ExecutionHostId | null
    gitOptions?: GitRuntimeOptions
  } = {}
): Promise<EnsureWorkspaceIgnoresResult> {
  const empty: EnsureWorkspaceIgnoresResult = { created: [], excluded: [] }
  if (!workspacePath || isProtectedRootPath(workspacePath)) {
    return empty
  }

  try {
    const host = parseExecutionHostId(options.executionHostId ?? LOCAL_EXECUTION_HOST_ID)
    if (host?.kind !== 'local') {
      return empty
    }

    const rootStats = await lstat(workspacePath).catch(() => null)
    if (!rootStats?.isDirectory()) {
      return empty
    }

    const missing: WorkspaceIgnoreFileName[] = []
    for (const fileName of WORKSPACE_IGNORE_FILES) {
      if (!(await pathExists(join(workspacePath, fileName)))) {
        missing.push(fileName)
      }
    }
    if (missing.length === 0) {
      return empty
    }

    const stacks = await detectWorkspaceStacks(workspacePath)
    const content = buildIgnoreFileContent(stacks)
    const created: WorkspaceIgnoreFileName[] = []

    for (const fileName of missing) {
      try {
        await writeFile(join(workspacePath, fileName), content, { flag: 'wx', encoding: 'utf8' })
        created.push(fileName)
      } catch (error) {
        if (errnoCodeOrUnknown(error) !== 'EEXIST') {
          throw error
        }
      }
    }

    if (created.length === 0) {
      return empty
    }

    const commonDir = await resolveGitCommonDirectory(workspacePath).catch(() => null)
    if (!commonDir) {
      return { created, excluded: [] }
    }

    const gitOptions = options.gitOptions ?? {}
    const tracked = await listTrackedFiles(workspacePath, created, gitOptions)
    const untracked = created.filter((file) => !tracked.has(file))
    if (untracked.length === 0) {
      return { created, excluded: [] }
    }

    const emptyIgnored: string[] = []
    const alreadyIgnored = new Set(
      await checkIgnoredPaths(workspacePath, untracked, gitOptions).catch(() => emptyIgnored)
    )
    const needsExclude = untracked.filter((file) => !alreadyIgnored.has(file))
    const excluded = await appendToGitCommonExclude(commonDir, needsExclude)
    return { created, excluded }
  } catch (error) {
    console.warn(`[workspace-ignores] failed to ensure ignore files for ${workspacePath}:`, error)
    return empty
  }
}

export async function ensureRegisteredWorkspaceIgnores(store: {
  getRepos: () => readonly { path: string; executionHostId?: ExecutionHostId | null }[]
  getFolderWorkspaces?: () => readonly { folderPath: string }[]
}): Promise<void> {
  const seen = new Set<string>()
  const targets: { path: string; executionHostId?: ExecutionHostId | null }[] = []

  for (const repo of store.getRepos()) {
    const key = normalizeRuntimePathForComparison(repo.path).toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      targets.push({ path: repo.path, executionHostId: repo.executionHostId })
    }
  }
  for (const folder of store.getFolderWorkspaces?.() ?? []) {
    const key = normalizeRuntimePathForComparison(folder.folderPath).toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      targets.push({ path: folder.folderPath, executionHostId: LOCAL_EXECUTION_HOST_ID })
    }
  }

  for (const target of targets) {
    await ensureWorkspaceIgnores(target.path, { executionHostId: target.executionHostId })
  }
}
