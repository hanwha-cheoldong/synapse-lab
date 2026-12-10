import type { Repo } from '../../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { RepoConfigFileName } from '../../../../../../shared/workspace-setup/repo-config-file'
import { useTranslate } from '@/i18n/use-translate'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { RepositoryIssueCommandSetting } from './RepositoryIssueCommandSetting'
import { useRepositoryIssueCommand } from './use-repository-issue-command'

/** The issue command needs a GitHub repo, so only Git projects mount its file inspection. */
export function RepositoryIssueCommandRow({
  repo,
  sharedFileName,
  repoHostIdentity,
  forceVisible
}: {
  repo: Repo
  sharedFileName: RepoConfigFileName
  repoHostIdentity: string
  forceVisible: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const issueCommand = useRepositoryIssueCommand({
    repoId: repo.id,
    repoHostIdentity,
    selectedHostId: getRepoExecutionHostId(repo)
  })
  return (
    <SearchableSetting
      title={t(
        'auto.components.settings.RepositoryHooksSection.da00f141c2',
        'Custom GitHub issue command'
      )}
      description={t(
        'auto.components.settings.RepositoryHooksSection.2cc27dc12b',
        'Optional per-user override for the linked-issue command.'
      )}
      className="py-4"
      forceVisible={forceVisible}
      keywords={['github issue command', 'issue command', 'workflow', 'agent', 'github']}
    >
      <RepositoryIssueCommandSetting {...issueCommand} sharedFileName={sharedFileName} />
    </SearchableSetting>
  )
}
