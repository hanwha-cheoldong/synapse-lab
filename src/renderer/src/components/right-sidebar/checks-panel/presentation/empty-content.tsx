import { githubCreationImageUploadAddress } from '@/components/github/github-creation-image-upload-address'
import React from 'react'
import { LoaderCircle } from 'lucide-react'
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
import { shouldForcePushWithLeaseForUpstream } from '../../../../../../shared/git/remotes/git-upstream-status'
import { ChecksPanelBranchActionButtons } from './checks-panel-branch-action-buttons'
import { checksPanelEmptyReviewActions } from './checks-panel-empty-review-inputs'
import {
  ChecksPanelOpenReviewButton,
  ChecksPanelRetryButton
} from './checks-panel-recovery-buttons'
import { isRateLimitRefresh } from '../review-state/checks-panel-review-state-model'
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
    prRefreshState,
    prRepoDefaultBaseRef,
    prStackedCreationSupported,
    prTitle,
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
    const actions = checksPanelEmptyReviewActions(reviewState, refreshFailure, canPublishBranch)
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
        {!holdingLoading && !operationInProgress && actions.showRow && (
          <div className="mt-3 flex flex-wrap gap-2">
            <ChecksPanelBranchActionButtons
              canPublishBranch={canPublishBranch}
              reviewShowSyncBranch={actions.showSyncBranch}
              reviewShowPullBranch={actions.showPullBranch}
              reviewShowForcePushBranch={actions.showForcePushBranch}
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
            {actions.showOpenReview && reviewState.openReviewUrl ? (
              <ChecksPanelOpenReviewButton
                url={reviewState.openReviewUrl}
                worktreeId={activeWorktreeId}
                disabled={isRemoteOperationActive}
              />
            ) : null}
            {actions.showRetryOrRefresh ? (
              <ChecksPanelRetryButton
                refreshing={emptyRefreshing}
                labelIsRefresh={actions.retryIsRefresh}
                disabled={
                  emptyRefreshing ||
                  isPublishingBranch ||
                  isRemoteOperationActive ||
                  reviewRecoveryRetryDisabled
                }
                onRetry={() => {
                  if (!activeWorktreeId) {
                    return
                  }
                  setEmptyRefreshing(true)
                  void handleRefresh().finally(() => {
                    setEmptyRefreshing(false)
                  })
                }}
              />
            ) : null}
          </div>
        )}
      </div>
    )
  }
  return null
}
