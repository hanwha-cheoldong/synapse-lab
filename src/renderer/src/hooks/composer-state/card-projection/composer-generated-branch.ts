import type { ComposerGeneratedBranch } from '@/components/new-workspace/composer/ComposerGeneratedBranchPreview'
import { toFolderWorkspaceLinkedTask } from '@/lib/workspace/creation/folder/folder-workspace-source-selection'
import { getWorkspaceSeedName } from '@/lib/workspace/creation/new-workspace'
import type { ComposerGroups } from '../composer-groups'

/** The same seed and links quick create sends, so the preview composes what the host will. */
export function composerGeneratedBranch(groups: ComposerGroups): ComposerGeneratedBranch {
  return {
    name: getWorkspaceSeedName({
      explicitName: groups.sourceContextState.name,
      linkedIssueNumber: groups.derivedComposerState.parsedLinkedIssueNumber,
      linkedPR: groups.workspaceIdentityState.linkedPR,
      fallbackName: groups.derivedComposerState.fallbackCreatureName
    }),
    ticketSource: {
      linkedWorkItem: toFolderWorkspaceLinkedTask(groups.sourceContextState.linkedWorkItem),
      linkedIssue: groups.derivedComposerState.parsedLinkedIssueNumber,
      linkedGitLabIssue: groups.workspaceIdentityState.linkedGitLabIssue
    },
    type: groups.workspaceIdentityState.branchType,
    onTypeChange: groups.workspaceIdentityState.setBranchType
  }
}
