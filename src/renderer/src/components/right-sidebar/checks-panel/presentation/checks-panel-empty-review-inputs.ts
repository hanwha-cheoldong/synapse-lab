import type { ChecksPanelReviewState } from '../review-state/checks-panel-review-state-model'

export function checksPanelEmptyReviewActions(
  reviewState: ChecksPanelReviewState,
  refreshFailure: string | null,
  canPublishBranch: boolean
) {
  const retryIsRefresh = reviewState.recovery.includes('refresh')
  const showRetryOrRefresh =
    Boolean(refreshFailure) || reviewState.recovery.includes('retry') || retryIsRefresh
  const showOpenReview =
    reviewState.recovery.includes('open_review') && Boolean(reviewState.openReviewUrl)
  const showSyncBranch = reviewState.workflowAction === 'sync_branch'
  const showPullBranch = reviewState.workflowAction === 'pull_branch'
  // Pull path keeps Force Push as the outline alternative.
  const showForcePushBranch = reviewState.workflowAction === 'force_push_branch' || showPullBranch
  return {
    retryIsRefresh,
    showRetryOrRefresh,
    showOpenReview,
    showSyncBranch,
    showPullBranch,
    showForcePushBranch,
    // Keep recovery actions independent so preserved composers still expose Retry after transient failures.
    showRow:
      canPublishBranch ||
      showSyncBranch ||
      showForcePushBranch ||
      showOpenReview ||
      showRetryOrRefresh
  }
}
