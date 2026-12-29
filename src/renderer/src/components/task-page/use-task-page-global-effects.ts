import type { TaskPageGroups } from './task-page-groups'
import { appStoreActions } from '@/store/actions'
import { useEffect } from 'react'
import { addAppKeyListener, removeAppKeyListener } from '@/lib/keyboard/app-keyboard-router'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { hasVisibleOverlay } from '@/lib/overlay-interaction/visible-overlay'
import { isEditableTarget } from '@/lib/text-input/focus/editable-target'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { useAppStore } from '@/store'
import { claimHistoryNavigation } from '@/lib/workspace/history-navigation-source-dedupe'
import { keybindingMatchesAction } from '../../../../shared/keybindings/matching'
import { useTaskPagePreflightRetry } from './use-task-page-preflight-retry'

function isTextEntryTarget(target: HTMLElement): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  )
}

// Why: Esc on a focused control outside Tasks (e.g. a sidebar note button) must not leave the task page.
function isTaskPageEscapeTarget(target: HTMLElement): boolean {
  return (
    target === document.body ||
    target === document.documentElement ||
    target.closest('[data-task-page]') !== null
  )
}

export function useTaskPageGlobalEffects(
  groups: Pick<
    TaskPageGroups,
    | 'taskPage'
    | 'providerStatus'
    | 'sourceState'
    | 'taskHosts'
    | 'sourceHosts'
    | 'githubLoad'
    | 'codeHostDetail'
    | 'newGitHubIssue'
    | 'jiraDetail'
    | 'detailPage'
    | 'linearDetail'
    | 'newLinearIssue'
    | 'newJiraIssue'
    | 'githubListing'
  >
) {
  const { activeModal } = groups.taskPage
  const {
    linearStatusContextKey,
    preflightStatusLoading,
    expectedPreflightContextKey,
    jiraStatusContextKey,
    providerRuntimeContextKey,
    linearStatusReady,
    jiraStatusReady
  } = groups.providerStatus
  const { taskSource } = groups.sourceState
  const { tasksRefreshing, tasksFiltering } = groups.githubLoad
  const { dialogWorkItem } = groups.codeHostDetail
  const { newIssueOpen } = groups.newGitHubIssue
  const { selectedJiraIssue } = groups.jiraDetail
  const { closeTaskDetailPage } = groups.detailPage
  const { selectedLinearIssue } = groups.linearDetail
  const { newLinearIssueOpen } = groups.newLinearIssue
  const { newJiraIssueOpen } = groups.newJiraIssue
  const { githubListPending } = groups.githubListing
  const { closeTaskPage, checkLinearConnection, refreshPreflightStatus, checkJiraConnection } =
    appStoreActions
  const githubTasksBusy = githubListPending || tasksRefreshing || tasksFiltering
  const taskDetailOpen = Boolean(dialogWorkItem || selectedJiraIssue || selectedLinearIssue)
  const creationModalOpen = Boolean(newIssueOpen || newLinearIssueOpen || newJiraIssueOpen)
  // GitHub and Linear details replace the list in-page; the Jira detail is a Sheet that owns Esc.
  const detailPageOpen =
    (taskSource === 'github' && Boolean(dialogWorkItem)) ||
    (taskSource === 'linear' && Boolean(selectedLinearIssue))
  useEffect(() => {
    // Why: when a modal is open, let it own Esc dismissal.
    if (selectedJiraIssue || creationModalOpen || activeModal !== 'none') {
      return
    }
    let fieldEscape: KeyboardEvent | null = null
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || isImeOwnedKeyboardEvent(event)) {
        return
      }
      const target = event.target
      if (!(target instanceof HTMLElement) || !isTaskPageEscapeTarget(target)) {
        return
      }

      if (detailPageOpen) {
        // Why: fields (reply, description, mentions) and overlays on the detail own Esc; the
        // router runs first in capture, so blurring here would also trigger their cancel.
        if (event.defaultPrevented || isTextEntryTarget(target) || hasVisibleOverlay()) {
          return
        }
        event.preventDefault()
        closeTaskDetailPage()
        return
      }

      // Why: open menus/popovers/selects own Esc; capture-phase leave would steal it from Radix.
      if (hasVisibleOverlay()) {
        return
      }

      // Esc first blurs input; leave the page only when focus is outside one.
      if (isTextEntryTarget(target)) {
        // Why: blurring here in capture would commit an edit before the field can cancel it.
        fieldEscape = event
        return
      }
      event.preventDefault()
      closeTaskPage()
    }
    const blurUnhandledField = (event: KeyboardEvent): void => {
      if (event !== fieldEscape) {
        return
      }
      fieldEscape = null
      if (!event.defaultPrevented && !event.isComposing && event.target instanceof HTMLElement) {
        event.preventDefault()
        event.target.blur()
      }
    }
    addAppKeyListener('keydown', onKeyDown)
    // Why: document runs after React fields and before window owners that skip a handled Escape.
    document.addEventListener('keydown', blurUnhandledField)
    return () => {
      removeAppKeyListener('keydown', onKeyDown)
      document.removeEventListener('keydown', blurUnhandledField)
    }
  }, [
    activeModal,
    closeTaskDetailPage,
    closeTaskPage,
    creationModalOpen,
    detailPageOpen,
    selectedJiraIssue
  ])
  useEffect(() => {
    if (!taskDetailOpen || creationModalOpen || activeModal !== 'none') {
      return
    }
    const shortcutPlatform = getShortcutPlatform()
    let handledMouseBack = false

    const onMouseDown = (event: MouseEvent): void => {
      if (event.button !== 3) {
        return
      }
      handledMouseBack = false
      event.preventDefault()
    }

    const onMouseBackRelease = (event: MouseEvent): void => {
      // Why: button 3 is the mouse "Back" side button; capture avoids inner stopPropagation swallowing it.
      if (event.button !== 3) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (handledMouseBack) {
        return
      }
      handledMouseBack = true
      if (claimHistoryNavigation('dom-input', 'back')) {
        closeTaskDetailPage()
      }
    }

    // Why: macOS mouse utilities (e.g. Logi Options+) remap side-buttons to browser.back chords, and some platforms emit BrowserBack.
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || isImeOwnedKeyboardEvent(event) || hasVisibleOverlay()) {
        return
      }
      const isBrowserBackKey = event.key === 'BrowserBack'
      const isBackChord = keybindingMatchesAction(
        'browser.back',
        event,
        shortcutPlatform,
        useAppStore.getState().keybindings
      )
      if (!isBrowserBackKey && !isBackChord) {
        return
      }
      if (!isBrowserBackKey && isEditableTarget(event.target)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat && claimHistoryNavigation('dom-input', 'back')) {
        closeTaskDetailPage()
      }
    }

    window.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('mouseup', onMouseBackRelease, true)
    window.addEventListener('auxclick', onMouseBackRelease, true)
    addAppKeyListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('mouseup', onMouseBackRelease, true)
      window.removeEventListener('auxclick', onMouseBackRelease, true)
      removeAppKeyListener('keydown', onKeyDown)
    }
  }, [activeModal, closeTaskDetailPage, creationModalOpen, taskDetailOpen])
  useEffect(() => {
    // The host owns freshness. Reopening Tasks can pick up an external install or sign-in.
    void refreshPreflightStatus()
  }, [expectedPreflightContextKey, refreshPreflightStatus])
  useTaskPagePreflightRetry(
    groups.sourceHosts.taskSourceHostAvailability,
    groups.taskHosts.runtimeTaskSourceHostIds,
    preflightStatusLoading,
    refreshPreflightStatus,
    groups.taskHosts.retryRuntimePreflight
  )
  useEffect(() => {
    if (!linearStatusReady) {
      void checkLinearConnection()
    }
    if (!jiraStatusReady) {
      void checkJiraConnection()
    }
  }, [
    checkJiraConnection,
    checkLinearConnection,
    jiraStatusContextKey,
    jiraStatusReady,
    linearStatusContextKey,
    linearStatusReady,
    providerRuntimeContextKey
  ])

  return { githubTasksBusy }
}
