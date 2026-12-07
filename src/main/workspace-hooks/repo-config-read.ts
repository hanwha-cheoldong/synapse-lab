import { readFile } from 'node:fs/promises'
import { parseRepoConfigFile } from '../../shared/workspace-setup/orca-yaml'
import type { OrcaHooks } from '../../shared/workspace-setup/orca-yaml-hook-types'
import {
  LEGACY_REPO_CONFIG_FILE_NAME,
  type RepoConfigFileName
} from '../../shared/workspace-setup/repo-config-file'
import {
  findRepoConfigFile,
  type SelectedRepoConfigFile
} from '../../shared/workspace-setup/repo-config-file-selection'
import { windowsFsPath } from '../wsl/filesystem/wsl-unc-drive-fs-path'
import { join } from 'node:path'

// A UNC drive-mount repo's file opens only through its drive path.
export function findWorkspaceConfigFile(rootPath: string): Promise<SelectedRepoConfigFile | null> {
  return findRepoConfigFile(rootPath, windowsFsPath)
}

async function parseConfigFile(file: SelectedRepoConfigFile): Promise<OrcaHooks | null> {
  try {
    return parseRepoConfigFile(await readFile(file.path, 'utf-8'), file.fileName)
  } catch {
    return null
  }
}

/** Reads one named file, for a caller whose selection was made elsewhere (a git ref). */
export function readNamedRepoConfig(
  rootPath: string,
  fileName: RepoConfigFileName
): Promise<OrcaHooks | null> {
  return parseConfigFile({ fileName, path: windowsFsPath(join(rootPath, fileName)) })
}

/** One selection and one parse, so the reported name and the hooks can't come from two files. */
export async function readWorkspaceRepoConfig(
  rootPath: string
): Promise<{ fileName: RepoConfigFileName; hooks: OrcaHooks | null } | null> {
  const file = await findWorkspaceConfigFile(rootPath)
  return file ? { fileName: file.fileName, hooks: await parseConfigFile(file) } : null
}

/**
 * Why: a broken synapse-lab.yaml hides a working orca.yaml, so whoever skipped it has to say why
 * nothing ran. An unusable orca.yaml stays as quiet as before.
 */
export function unusableRepoConfigMessage(
  rootPath: string,
  config: { fileName: RepoConfigFileName; hooks: OrcaHooks | null } | null
): string | undefined {
  if (!config || config.fileName === LEGACY_REPO_CONFIG_FILE_NAME || config.hooks) {
    return undefined
  }
  return `${config.fileName} in ${rootPath} could not be read or has no supported settings, so none of its commands ran. ${LEGACY_REPO_CONFIG_FILE_NAME} is not used while ${config.fileName} exists.`
}

export async function describeUnusableRepoConfig(rootPath: string): Promise<string | undefined> {
  return unusableRepoConfigMessage(rootPath, await readWorkspaceRepoConfig(rootPath))
}
