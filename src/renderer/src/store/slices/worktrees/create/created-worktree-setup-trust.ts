import { reportedRepoConfigFileName } from '../../../../../../shared/workspace-setup/repo-config-file'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import type { AppState } from '@/store/types'
import { confirmCreatedWorktreeSetupContent } from '@/runtime/repo-hooks/ensure-hooks-confirmed'
import { showHookSkippedWarningToast } from '@/runtime/repo-hooks/hook-script-confirmation'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { runtimeEnvironmentSupportsCapability } from '@/runtime/rpc/compatibility/runtime-capability-proof'
import { toRuntimeWorktreeSelector } from '@/runtime/rpc/targets/runtime-worktree-selector'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  WORKTREE_RUN_APPROVED_SETUP_RUNTIME_CAPABILITY,
  PROJECT_GROUP_FOLDER_SETUP_RUNTIME_CAPABILITY
} from '../../../../../../shared/remote-runtime/protocol/worktree-runtime-capabilities'
import type {
  CreateWorktreeResult,
  RunApprovedWorktreeSetupArgs,
  RunApprovedWorktreeSetupResult,
  SetupTrustMismatch
} from '../../../../../../shared/worktree/create-types'

/**
 * The host created the workspace but skipped setup because its branch's commands differ from the
 * approved ones. Show those commands; approving runs them in the workspace, declining leaves a
 * toast that reopens the review.
 */
export function reviewSetupTrustMismatch(
  getState: () => AppState,
  repoId: string,
  hostId: ExecutionHostId | undefined,
  result: Pick<CreateWorktreeResult, 'setupTrustMismatch' | 'worktree'>,
  target: RuntimeClientTarget,
  context: 'workspace' | 'vm' = 'workspace'
): void {
  const mismatch = result.setupTrustMismatch
  if (!mismatch) {
    return
  }
  reviewCreatedWorktreeSetup(
    { getState, repoId, hostId, worktreeId: result.worktree.id, target, context },
    mismatch
  )
}

type CreatedWorktreeSetupReview = {
  getState: () => AppState
  repoId: string
  hostId: ExecutionHostId | undefined
  worktreeId: string
  target: RuntimeClientTarget
  context: 'workspace' | 'vm'
}

function reviewCreatedWorktreeSetup(
  review: CreatedWorktreeSetupReview,
  mismatch: SetupTrustMismatch
): void {
  void (async () => {
    const approval = await confirmCreatedWorktreeSetupContent(
      review.getState,
      review.repoId,
      mismatch,
      review.hostId,
      'created-branch',
      review.context
    )
    if (approval.decision !== 'run' || approval.approvedContentHash === undefined) {
      showSetupSkippedToast(review, mismatch)
      return
    }
    const outcome = await runApprovedWorktreeSetup(review.target, {
      worktreeId: review.worktreeId,
      approvedSetupHash: approval.approvedContentHash
    })
    if (outcome.status === 'mismatch') {
      // The file changed again after the review; offer the new content rather than run the old.
      showSetupSkippedToast(review, outcome.setupTrustMismatch, 'changed-again')
    } else if (outcome.status === 'unsupported') {
      toast.warning(
        translate(
          'worktree.setupTrust.hostUnsupported',
          'Approved. Update Orca on the workspace host to run setup for an existing workspace.'
        )
      )
    }
  })().catch((error: unknown) => {
    console.error('Failed to run the approved workspace setup:', error)
    toast.error(translate('worktree.setupTrust.runFailed', 'Could not start setup.'))
  })
}

function showSetupSkippedToast(
  review: CreatedWorktreeSetupReview,
  mismatch: SetupTrustMismatch,
  reason: 'declined' | 'changed-again' = 'declined'
): void {
  const fileName = reportedRepoConfigFileName(mismatch.configFileName)
  showHookSkippedWarningToast({
    message:
      reason === 'changed-again'
        ? translate(
            'worktree.setupTrust.changedAgain',
            "Setup didn't run: this workspace's {{fileName}} changed again since you reviewed it.",
            { fileName }
          )
        : translate(
            'worktree.setupTrust.createdBranchSkipped',
            "Setup didn't run: this workspace's branch has different {{fileName}} setup commands than the ones you approved.",
            { fileName }
          ),
    action: {
      label: translate('worktree.setupTrust.reviewAction', 'Review setup'),
      onClick: () => reviewCreatedWorktreeSetup(review, mismatch)
    }
  })
}

async function runApprovedWorktreeSetup(
  target: RuntimeClientTarget,
  args: RunApprovedWorktreeSetupArgs
): Promise<RunApprovedWorktreeSetupResult> {
  if (target.kind === 'environment') {
    const supported = await runtimeEnvironmentSupportsCapability(
      target.environmentId,
      args.worktreeId.startsWith('folder:')
        ? PROJECT_GROUP_FOLDER_SETUP_RUNTIME_CAPABILITY
        : WORKTREE_RUN_APPROVED_SETUP_RUNTIME_CAPABILITY
    ).catch(() => false)
    return supported
      ? callRuntimeRpc<RunApprovedWorktreeSetupResult>(target, 'worktree.runApprovedSetup', {
          worktree: toRuntimeWorktreeSelector(args.worktreeId),
          approvedSetupHash: args.approvedSetupHash
        })
      : { status: 'unsupported' }
  }
  const run = window.api.worktrees.runApprovedSetup
  return run ? run(args) : { status: 'unsupported' }
}
