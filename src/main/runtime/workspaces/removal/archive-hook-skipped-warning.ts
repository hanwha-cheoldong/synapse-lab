import { findWorkspaceConfigFile } from '../../../workspace-hooks/repo-config-read'
import { PREFERRED_REPO_CONFIG_FILE_NAME } from '../../../../shared/workspace-setup/repo-config-file'

export async function archiveHookSkippedWarning(
  repoPath: string,
  worktreePath: string
): Promise<string> {
  const configFileName =
    (await findWorkspaceConfigFile(repoPath))?.fileName ?? PREFERRED_REPO_CONFIG_FILE_NAME
  return `${configFileName} archive hook skipped for ${worktreePath}; pass --run-hooks to run it.`
}
