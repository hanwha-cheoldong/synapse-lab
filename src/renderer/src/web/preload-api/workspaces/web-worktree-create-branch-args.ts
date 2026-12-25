import type { PreloadApi } from '../../../../../preload/api-types'

type CreateWorktreeArgs = Parameters<NonNullable<PreloadApi['worktrees']>['create']>[0]

export function webWorktreeCreateBranchArgs(args: CreateWorktreeArgs) {
  return {
    branchNameOverride: args.branchNameOverride,
    linkedBitbucketDataCenterPR: args.linkedBitbucketDataCenterPR,
    ...(args.branchType ? { branchType: args.branchType } : {}),
    ...(args.branchIntent ? { branchIntent: args.branchIntent } : {})
  }
}
