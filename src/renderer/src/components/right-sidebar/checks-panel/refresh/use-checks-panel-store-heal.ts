import { useEffect, useRef, type RefObject } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { CoalescedPollRunner } from '../../../../lib/source-control/refresh/coalesced-poll-runner'
import type { ChecksPanelControllerState } from '../panel/use-checks-panel-controller-state'

type StoreHealInput = {
  activeWorktreeId: string | null | undefined
  gitStatusInvalidation: ChecksPanelControllerState['gitStatusInvalidation']
  gitStatusPollingReady: boolean
  gitStatusPollRunnerRef: RefObject<CoalescedPollRunner | null>
  gitStatusSnapshot: ChecksPanelControllerState['gitStatusSnapshot']
  panelContextKey: string
}

export function useChecksPanelStoreHeal({
  activeWorktreeId,
  gitStatusInvalidation,
  gitStatusPollingReady,
  gitStatusPollRunnerRef,
  gitStatusSnapshot,
  panelContextKey
}: StoreHealInput) {
  // Why primitives: the poller replaces the entries array on every line-count change, which the panel never reads.
  const storeDirty = (gitStatusInvalidation?.length ?? 0) > 0
  const storeHead = useAppStoreKey('gitStatusHeadByWorktree', (gitStatusHeadByWorktree) =>
    activeWorktreeId ? gitStatusHeadByWorktree[activeWorktreeId] : undefined
  )
  const committedSnapshotStoreRef = useRef(gitStatusInvalidation)
  const storeSeenRef = useRef({ storeDirty, storeHead })
  const snapshotHead = gitStatusSnapshot?.gitIdentity?.head?.trim() || storeHead
  const snapshotMissedStore =
    gitStatusPollingReady &&
    gitStatusSnapshot?.contextKey === panelContextKey &&
    (gitStatusSnapshot.hasUncommittedChanges !== storeDirty ||
      (Boolean(storeHead) && snapshotHead !== storeHead))

  // Why: a read that caught a state the store never saw (or committed after a newer entries array landed)
  // must heal once per newer entries publication without staling an in-flight read.
  useEffect(() => {
    const previous = storeSeenRef.current
    storeSeenRef.current = { storeDirty, storeHead }
    if (
      snapshotMissedStore &&
      committedSnapshotStoreRef.current !== gitStatusInvalidation &&
      // A dirty or head change already re-runs the read below; triggering here would duplicate it.
      previous.storeDirty === storeDirty &&
      previous.storeHead === storeHead
    ) {
      committedSnapshotStoreRef.current = gitStatusInvalidation
      gitStatusPollRunnerRef.current?.run()
    }
  }, [
    gitStatusInvalidation,
    gitStatusPollRunnerRef,
    gitStatusSnapshot,
    snapshotMissedStore,
    storeDirty,
    storeHead
  ])
  return { storeDirty, storeHead, committedSnapshotStoreRef }
}
