import { githubCreationImageUploadAddress } from '@/components/github/github-creation-image-upload-address'
import React from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DetachedHeadBadge } from '@/components/source-control/DetachedHeadBadge'
import { CreateHostedReviewComposer } from '../../hosted-review/creation/CreateHostedReviewComposer'
import {
  checksPanelDivergedTwins,
  checksPanelOperationLabel,
  shouldShowChecksPanelPublishBranchAction
} from './checks-panel-empty-state'
import { resolveChecksPanelEmptyViewState } from './checks-panel-empty-view-state'
import {
  ChecksPanelFolderNotice,
  ChecksPanelNoWorkspaceNotice,
  ChecksPanelUnlinkedPrNotice
} from './empty-content-notices'
import { useMinimumLoadingHold } from './use-minimum-loading-hold'
import { openChecksPanelHostedReviewUrl } from '../review-actions/checks-panel-hosted-review-click-routing'
import { shouldForcePushWithLeaseForUpstream } from '../../../../../../shared/git/remotes/git-upstream-status'
import { ChecksPanelBranchActionButtons } from './checks-panel-branch-action-buttons'
import { isRateLimitRefresh } from '../review-state/checks-panel-review-state-model'
import { isMacPlatform } from '../../../terminal-pane/links/terminal-link-open-hints'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { localizedHostedReviewCopy } from '@/i18n/hosted-review-localized-copy'
import { isGitHubPRSuppressed } from '../../../../../../shared/worktree/hosted-review/github-pr-suppression'
import type { ChecksPanelEmptyContentModel } from './empty-content-props'
import { useNow } from '@/lib/window-activity/use-now'

export function ChecksPanelEmptyContent({
  model
}: {
  model: ChecksPanelEmptyContentModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  // Tick only for GitHub retry timing; idle/folder composers must not rerender every second.
  const now = useNow(
    1000,
    model.prRefreshState?.nextAutoRetryAt !== undefined ||
      model.prRefreshState?.retryDisabledUntil !== undefined
  )
  const {
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    checksPanelHasHardRefreshError,
    checksPanelReviewLookup,
    checksPanelReviewLookupResult,
    confirmedReadiness,
    conflictOperation,
    createComposerOpen,
    createPrError,
    createPrPushFirst,
    detachedHeadDisplay,
    eligibilitySettledContextKey,
    emptyRefreshing,
    entryHostedReviewFetchInFlight,
    gitStatusInputs,
    gitStatusProbeErrorContextKey,
    handleCancelGeneratePullRequestFields,
    handleCreatePullRequest,
    handleGeneratePullRequestFields,
    handleLinkSuppressedPullRequest,
    handlePrBaseChange,
    handlePrTitleChange,
    handlePublishBranch,
    handleRefresh,
    handleSyncBranch,
    handlePullBranch,
    handleForcePushBranch,
    isPullingBranch,
    isForcePushingBranch,
    hardRefreshError,
    hostedReviewCreateCopy,
    hostedReviewCreateProvider,
    hostedReviewCreation,
    isCreatingPr,
    isFolder,
    isGitHubReviewContext,
    isPanelVisible,
    isPublishingBranch,
    isRemoteOperationActive,
    isSyncingBranch,
    linkedGitLabMR,
    linkedPR,
    linkedReviewNumber,
    manualRefreshError,
    orcaRebase,
    panelContextKey,
    prAiGenerationEnabled,
    prBase,
    prBaseQuery,
    prBaseResults,
    prBaseSearchError,
    prBaseSearchPending,
    prBody,
    prDraft,
    prFetchedAt,
    prGenerateDisabled,
    prGenerateDisabledReason,
    prGenerateError,
    prGenerating,
    prNumber,
    prRepoDefaultBaseRef,
    prStackedCreationSupported,
    prTitle,
    prRefreshState,
    publishActionHasUncommittedChanges,
    publishActionRemoteStatus,
    repo,
    setEmptyRefreshing,
    setPrBaseQuery,
    setPrBaseResults,
    setPrBody,
    setPrDraft,
    sourceControlAiActionsVisible,
    stackParentReview,
    suppressedGitHubPR
  } = model
  const emptyReviewIsGitLab = linkedGitLabMR !== null || hostedReviewCreation?.provider === 'gitlab'
  const emptyReviewCopy = localizedHostedReviewCopy(emptyReviewIsGitLab ? 'gitlab' : 'github', t)
  const canShowEmptyState =
    Boolean(activeWorktree) &&
    !isFolder &&
    !activeReview &&
    !(
      prNumber !== null &&
      linkedReviewNumber === null &&
      isGitHubPRSuppressed({ linkedPR, suppressedGitHubPR }, prNumber)
    )
  const emptyViewState = canShowEmptyState
    ? resolveChecksPanelEmptyViewState(
        {
          operationLabel: checksPanelOperationLabel(conflictOperation, t),
          reviewLabel: emptyReviewCopy.reviewLabel,
          reviewShortLabel: emptyReviewCopy.shortLabel,
          providerName: hostedReviewCreateCopy.providerName,
          isGitHubProvider: hostedReviewCreateProvider === 'github',
          reviewLookup: checksPanelReviewLookup,
          openReviewUrl: checksPanelReviewLookupResult.openReviewUrl,
          eligibilityBlockedReason: hostedReviewCreation?.blockedReason,
          confirmedReadiness: confirmedReadiness.confirmed,
          confirmedNeedsPush: confirmedReadiness.needsPush,
          hasUpstream: publishActionRemoteStatus?.hasUpstream,
          branch,
          isPanelVisible,
          hasRepo: Boolean(repo),
          isFolder,
          prFetchedAt,
          hasUncommittedChanges: gitStatusInputs.hasUncommittedChanges,
          gitStatusProbeErrorContextKey,
          panelContextKey,
          hasHostedReviewCreation: hostedReviewCreation !== null,
          eligibilitySettledContextKey,
          isGitHubReviewContext,
          entryHostedReviewFetchInFlight,
          checksPanelHasHardRefreshError,
          hardRefreshError,
          prRefreshState,
          requiresForcePushWithLease:
            shouldForcePushWithLeaseForUpstream(publishActionRemoteStatus),
          divergedTwins: checksPanelDivergedTwins(
            publishActionRemoteStatus,
            orcaRebase,
            branch,
            activeWorktree?.pushTarget
          )
        },
        t
      )
    : null
  const minimumLoadingHold = useMinimumLoadingHold({
    holdKey: isPanelVisible && canShowEmptyState ? panelContextKey : '',
    isLoading: Boolean(emptyViewState?.reviewState.isLoading),
    title: emptyViewState?.reviewState.title ?? '',
    description: emptyViewState?.reviewState.description ?? ''
  })

  if (!activeWorktree) {
    return <ChecksPanelNoWorkspaceNotice />
  }
  if (isFolder) {
    return <ChecksPanelFolderNotice />
  }

  const currentGitHubPRIsSuppressed =
    prNumber !== null && isGitHubPRSuppressed({ linkedPR, suppressedGitHubPR }, prNumber)
  if (!activeReview && linkedReviewNumber === null && currentGitHubPRIsSuppressed) {
    return (
      <ChecksPanelUnlinkedPrNotice
        suppressedGitHubPR={suppressedGitHubPR}
        onRelink={handleLinkSuppressedPullRequest}
      />
    )
  }

  if (!activeReview && emptyViewState) {
    // Detached HEAD during Git operations does not mean the original branch lost its PR.
    const operationInProgress = conflictOperation !== 'unknown'
    const canPushCreate = hostedReviewCreation?.blockedReason === 'needs_push'
    const shouldPushBeforeCreateReview = createPrPushFirst || canPushCreate
    const canPublishBranch =
      isPublishingBranch ||
      (!publishActionHasUncommittedChanges &&
        shouldShowChecksPanelPublishBranchAction({
          hostedReviewBlockedReason: hostedReviewCreation?.blockedReason,
          hasUpstream: publishActionRemoteStatus?.hasUpstream,
          hasCurrentBranch: Boolean(branch)
        }))
    const { emptyRefreshInput, reviewState } = emptyViewState
    const holdingLoading = minimumLoadingHold.isHolding
    const showLoadingIndicator = holdingLoading || Boolean(reviewState.isLoading)
    // Classified GitHub states carry the next step (sign in, or wait for the limit), so they win.
    const refreshFailure =
      holdingLoading ||
      emptyRefreshInput?.status === 'error' ||
      isRateLimitRefresh(emptyRefreshInput)
        ? null
        : manualRefreshError
    const emptyStateCopy = refreshFailure
      ? {
          title: t('auto.components.status.bar.tooltip.e740f92596', 'Refresh failed'),
          description: refreshFailure
        }
      : { title: minimumLoadingHold.title, description: minimumLoadingHold.description }
    const reviewStateAutoRetryText =
      reviewState.autoRetryAt !== undefined && reviewState.autoRetryAt > now
        ? t(
            'auto.components.right.sidebar.ChecksPanel.review.auto_retry',
            'Orca will retry at {{time}}.',
            { time: new Date(reviewState.autoRetryAt).toLocaleTimeString(intlLocale) }
          )
        : null
    const reviewRecoveryRetryDisabled =
      reviewState.retryDisabledUntil !== undefined && now < reviewState.retryDisabledUntil
    const reviewRecoveryLabelIsRefresh = reviewState.recovery.includes('refresh')
    const reviewShowRetryOrRefresh =
      Boolean(refreshFailure) ||
      reviewState.recovery.includes('retry') ||
      reviewRecoveryLabelIsRefresh
    const reviewShowOpenReview =
      reviewState.recovery.includes('open_review') && Boolean(reviewState.openReviewUrl)
    const reviewShowSyncBranch = reviewState.workflowAction === 'sync_branch'
    const reviewShowPullBranch = reviewState.workflowAction === 'pull_branch'
    // Pull path keeps Force Push as the outline alternative.
    const reviewShowForcePushBranch =
      reviewState.workflowAction === 'force_push_branch' || reviewShowPullBranch
    // Keep recovery actions independent so preserved composers still expose Retry after transient failures.
    const reviewShowActionRow =
      canPublishBranch ||
      reviewShowSyncBranch ||
      reviewShowForcePushBranch ||
      (reviewShowOpenReview && Boolean(reviewState.openReviewUrl)) ||
      reviewShowRetryOrRefresh
    return (
      <div className="px-4 py-6">
        {detachedHeadDisplay && (
          <div className="mb-3">
            <DetachedHeadBadge display={detachedHeadDisplay} side="bottom" />
          </div>
        )}
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {!refreshFailure && showLoadingIndicator && (
            <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
          )}
          <span>{emptyStateCopy.title}</span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{emptyStateCopy.description}</div>
        {!holdingLoading && !refreshFailure && reviewState.detail ? (
          <div className="mt-1 text-xs text-muted-foreground">{reviewState.detail}</div>
        ) : null}
        {!holdingLoading && !refreshFailure && reviewStateAutoRetryText ? (
          <div className="mt-1 text-xs text-muted-foreground">{reviewStateAutoRetryText}</div>
        ) : null}
        {!holdingLoading && !operationInProgress && createComposerOpen ? (
          <div className="mt-4 border-t border-border pt-3">
            <CreateHostedReviewComposer
              key={panelContextKey}
              className="p-0"
              imageUploadPending={model.prImageUploadPending}
              imageUpload={githubCreationImageUploadAddress(
                model.repo,
                model.activeWorktreePath,
                hostedReviewCreateProvider,
                model.onPrImageUploadPending
              )}
              provider={hostedReviewCreateProvider}
              branch={branch}
              base={prBase}
              repoDefaultBase={prRepoDefaultBaseRef}
              setBase={handlePrBaseChange}
              title={prTitle}
              setTitle={handlePrTitleChange}
              body={prBody}
              setBody={setPrBody}
              draft={prDraft}
              setDraft={setPrDraft}
              stackedCreationSupported={prStackedCreationSupported}
              stackParentReview={stackParentReview}
              baseQuery={prBaseQuery}
              setBaseQuery={setPrBaseQuery}
              baseResults={prBaseResults}
              setBaseResults={setPrBaseResults}
              baseSearchPending={prBaseSearchPending}
              baseSearchError={prBaseSearchError}
              aiGenerationEnabled={sourceControlAiActionsVisible && prAiGenerationEnabled}
              generating={prGenerating}
              generateDisabled={prGenerateDisabled}
              generateDisabledReason={prGenerateDisabledReason}
              generateError={prGenerateError}
              createError={createPrError}
              isCreating={isCreatingPr}
              pushBeforeCreate={shouldPushBeforeCreateReview}
              primaryAction={{
                disabled: isCreatingPr || isPublishingBranch || isRemoteOperationActive,
                title: shouldPushBeforeCreateReview
                  ? t(
                      'auto.components.right.sidebar.ChecksPanel.98f4c37b33',
                      'Push & Create {{value0}}',
                      { value0: emptyReviewCopy.shortLabel }
                    )
                  : t('auto.components.right.sidebar.ChecksPanel.889cdfba04', 'Create {{value0}}', {
                      value0: emptyReviewCopy.shortLabel
                    })
              }}
              onGenerate={() => void handleGeneratePullRequestFields()}
              onCancelGenerate={handleCancelGeneratePullRequestFields}
              onPrimaryAction={(stacked) => void handleCreatePullRequest(stacked)}
            />
          </div>
        ) : null}
        {!holdingLoading && !operationInProgress && reviewShowActionRow && (
          <div className="mt-3 flex flex-wrap gap-2">
            <ChecksPanelBranchActionButtons
              canPublishBranch={canPublishBranch}
              reviewShowSyncBranch={reviewShowSyncBranch}
              reviewShowPullBranch={reviewShowPullBranch}
              reviewShowForcePushBranch={reviewShowForcePushBranch}
              isPublishingBranch={isPublishingBranch}
              isSyncingBranch={isSyncingBranch}
              isPullingBranch={isPullingBranch}
              isForcePushingBranch={isForcePushingBranch}
              isRemoteOperationActive={isRemoteOperationActive}
              onPublish={handlePublishBranch}
              onSync={handleSyncBranch}
              onPull={handlePullBranch}
              onForcePush={handleForcePushBranch}
            />
            {reviewShowOpenReview && reviewState.openReviewUrl ? (
              <Button
                size="xs"
                variant="outline"
                disabled={isRemoteOperationActive}
                onClick={(event) =>
                  openChecksPanelHostedReviewUrl({
                    url: reviewState.openReviewUrl as string,
                    event,
                    isMac: isMacPlatform(),
                    worktreeId: activeWorktreeId
                  })
                }
              >
                {t('auto.components.right.sidebar.ChecksPanel.review.open_review', 'Open Review')}
              </Button>
            ) : null}
            {reviewShowRetryOrRefresh ? (
              <Button
                size="xs"
                variant="outline"
                disabled={
                  emptyRefreshing ||
                  isPublishingBranch ||
                  isRemoteOperationActive ||
                  reviewRecoveryRetryDisabled
                }
                onClick={() => {
                  if (!activeWorktreeId) {
                    return
                  }
                  setEmptyRefreshing(true)
                  void handleRefresh().finally(() => {
                    setEmptyRefreshing(false)
                  })
                }}
              >
                {emptyRefreshing
                  ? t('auto.components.right.sidebar.ChecksPanel.71026ca2cb', 'Refreshing…')
                  : reviewRecoveryLabelIsRefresh
                    ? t('auto.components.right.sidebar.ChecksPanel.7f4489f370', 'Refresh')
                    : t('auto.components.right.sidebar.ChecksPanel.review.retry', 'Retry')}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    )
  }
  return null
}
