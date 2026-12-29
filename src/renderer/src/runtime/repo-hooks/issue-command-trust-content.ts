import { reportedRepoConfigFileName } from '../../../../shared/workspace-setup/repo-config-file'
import type { IssueCommandReadResult } from '../../../../shared/rpc-contract/repo-rpc-results'

export function getIssueCommandTrustContent(result: IssueCommandReadResult): string {
  if (result.source === 'local') {
    return (result.localContent ?? '').trim()
  }
  if (result.source === 'shared') {
    return (result.sharedContent ?? '').trim()
  }
  return ''
}

// A committed .orca/issue-command came from the repo, so it needs the same trust as the repo config.
export function isUserOwnedIssueCommand(result: IssueCommandReadResult): boolean {
  return result.source === 'local' && result.localUntracked === true
}

export function getIssueCommandTrustSourceName(result: IssueCommandReadResult): string {
  return result.source === 'local'
    ? '.orca/issue-command'
    : reportedRepoConfigFileName('sharedFileName' in result ? result.sharedFileName : undefined)
}
