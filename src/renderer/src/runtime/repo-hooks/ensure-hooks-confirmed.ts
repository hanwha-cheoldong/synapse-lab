import { findHookRepo, hookRepoOwnerHostId } from './hook-owner-resolution'
import { projectGroupHookTrustKey } from '../../../../shared/workspace-setup/hooks/workspace-hook-owner'
import type { AppState } from '@/store/types'
import type {
  OrcaHooks,
  PersistedTrustedOrcaHooks
} from '../../../../shared/workspace-setup/orca-yaml-hook-types'
import {
  isPairedRuntimeHostId,
  readPairedHostOrcaHookTrust,
  reposForPairedHookTrustHost
} from './remote-orca-hook-trust'
import { resolveHookCommandSourcePolicy } from '../../../../shared/workspace-setup/hooks/hook-command-source-policy'
import { getSetupTrustContent } from '../../../../shared/workspace-setup/hooks/orca-hook-setup-config'
import { hashOrcaHookScript } from './orca-hook-trust'
import type { OrcaHookTrustKind } from '../../../../shared/workspace-setup/hooks/orca-hook-trust-entries'
import { getVmRecipeTrustContent } from './vm-recipe-trust-content'
import type { SetupHooksCreateSource } from '../../../../shared/worktree/setup-hooks-create-source'
import {
  getIssueCommandTrustContent,
  getIssueCommandTrustSourceName,
  isUserOwnedIssueCommand
} from './issue-command-trust-content'
import { reportedRepoConfigFileName } from '../../../../shared/workspace-setup/repo-config-file'
import type { SetupTrustMismatch } from '../../../../shared/worktree/create-types'
import {
  checkRuntimeHooks,
  checkRuntimeGroupHooks,
  readRuntimeIssueCommand
} from '@/runtime/repo-hooks/runtime-hooks-client'
import {
  confirmScriptContent,
  HOOK_TRUST_ABORTED,
  isDesktopHookRepoTrusted,
  raceHookTrustAbort,
  skipHookApproval,
  RUN_ANY,
  type HookTrustApproval,
  type HookTrustContext,
  type SkippedSetupReview
} from './hook-script-confirmation'
export type { HookTrustApproval, SkippedSetupReview } from './hook-script-confirmation'
export {
  readAndConfirmRuntimeIssueCommand,
  type ConfirmedRuntimeIssueCommand
} from './confirm-runtime-issue-command'
import { enqueueTrustPrompt, NEVER_CANCEL_TRUST_CHECK } from './trust-prompt-queue'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'

export async function ensureHooksConfirmed(
  ...args: Parameters<typeof ensureHooksApproved>
): Promise<'run' | 'skip'> {
  return (await ensureHooksApproved(...args)).decision
}

/**
 * Re-prompt with setup content that a create or automation run skipped because it differs from
 * what was approved. Always trust approves the repo; Run once leaves trust unchanged.
 */
export function confirmCreatedWorktreeSetupContent(
  getState: () => AppState,
  repoId: string,
  { scriptContent, configFileName }: Pick<SetupTrustMismatch, 'scriptContent' | 'configFileName'>,
  hostId?: ExecutionHostId,
  review: SkippedSetupReview = 'created-branch',
  context: HookTrustContext = review === 'automation' ? 'automation' : 'workspace'
): Promise<HookTrustApproval> {
  return enqueueTrustPrompt(async () => {
    const approval = await confirmScriptContent(
      getState(),
      repoId,
      'setup',
      scriptContent,
      hostId,
      undefined,
      undefined,
      review,
      context,
      undefined,
      undefined,
      reportedRepoConfigFileName(configFileName)
    )
    // Repo-wide trust approves any content, but the host runs only content it can match.
    return approval.decision === 'run' && approval.approvedContentHash === undefined
      ? { decision: 'run', approvedContentHash: await hashOrcaHookScript(scriptContent) }
      : approval
  })
}

/** Prompt to review and approve a repo's orca.yaml script from a post-delete toast or settings. */
export function reviewOrcaYamlApproval(
  getState: () => AppState,
  repoId: string,
  scriptKind: 'setup' | 'archive',
  hostId?: ExecutionHostId,
  review: Extract<SkippedSetupReview, 'deleted-archive' | 'settings'> = 'settings',
  runtimeOwnerEnvironmentId?: string | null,
  signal?: AbortSignal
): Promise<HookTrustApproval> {
  return enqueueTrustPrompt(async () => {
    if (signal?.aborted) {
      return skipHookApproval('cancelled')
    }
    const state = getState()
    let resolvedHostId: ExecutionHostId
    let scriptContent: string
    let pairedTrust: PersistedTrustedOrcaHooks | undefined
    try {
      resolvedHostId = hookRepoOwnerHostId(state, repoId, hostId, runtimeOwnerEnvironmentId)
      if (!findHookRepo(state, repoId, resolvedHostId)) {
        return skipHookApproval('inspection-failed')
      }
      if (isPairedRuntimeHostId(resolvedHostId)) {
        const remoteTrust = await raceHookTrustAbort(
          readPairedHostOrcaHookTrust(resolvedHostId, { signal }),
          signal
        )
        if (remoteTrust === HOOK_TRUST_ABORTED || signal?.aborted) {
          return skipHookApproval('cancelled')
        }
        pairedTrust = remoteTrust ?? {}
      }
      const trustKind: OrcaHookTrustKind = review === 'settings' ? 'archive' : scriptKind
      const trustRepos = pairedTrust
        ? [...reposForPairedHookTrustHost(state.repos, resolvedHostId)]
        : state.repos
      if (
        isDesktopHookRepoTrusted(
          pairedTrust ? { ...state, repos: trustRepos, trustedOrcaHooks: pairedTrust } : state,
          repoId,
          'workspace',
          trustKind,
          resolvedHostId
        )
      ) {
        return RUN_ANY
      }
      const group = state.projectGroups.find((entry) => projectGroupHookTrustKey(entry) === repoId)
      const result = await raceHookTrustAbort(
        group
          ? checkRuntimeGroupHooks(getRepoExecutionHostId(group), group.id)
          : checkRuntimeHooks(resolvedHostId, repoId, {}),
        signal
      )
      if (result === HOOK_TRUST_ABORTED || signal?.aborted) {
        return skipHookApproval('cancelled')
      }
      // Why: malformed or empty orca.yaml returns status='ok' with hasHooks=true, hooks=null; fail closed on Approve.
      if (result.status === 'error' || (result.hasHooks && !result.hooks)) {
        return skipHookApproval('inspection-failed')
      }
      const yamlHooks = (result.hooks as OrcaHooks | null) ?? null
      scriptContent =
        scriptKind === 'setup'
          ? getSetupTrustContent(yamlHooks)
          : (yamlHooks?.scripts?.archive ?? '').trim()
    } catch {
      return skipHookApproval('inspection-failed')
    }
    const latest = getState()
    // Why: if the captured owner disappeared mid-read, confirming could trust a same-ID repo on another host.
    return !findHookRepo(latest, repoId, resolvedHostId)
      ? skipHookApproval('inspection-failed')
      : confirmScriptContent(
          latest,
          repoId,
          scriptKind,
          scriptContent,
          resolvedHostId,
          undefined,
          signal,
          review,
          'workspace',
          resolvedHostId,
          pairedTrust
        )
  })
}

export async function ensureHooksApproved(
  // Read current trust when dequeued so earlier prompts’ decisions apply.
  stateOrGetter: AppState | (() => AppState),
  repoId: string,
  scriptKind: OrcaHookTrustKind,
  hostId?: ExecutionHostId,
  runtimeOwnerEnvironmentId?: string | null,
  isCancelled: () => boolean = NEVER_CANCEL_TRUST_CHECK,
  signal?: AbortSignal,
  /** Setup for a create: read the repo config at the ref it checks out, not the project checkout. */
  createSource?: SetupHooksCreateSource,
  context: HookTrustContext = 'workspace'
): Promise<HookTrustApproval> {
  return enqueueTrustPrompt(async () => {
    if (isCancelled() || signal?.aborted) {
      return skipHookApproval('cancelled')
    }
    const state = typeof stateOrGetter === 'function' ? stateOrGetter() : stateOrGetter
    if (isDesktopHookRepoTrusted(state, repoId, context, scriptKind, hostId)) {
      return RUN_ANY
    }

    let scriptContent = ''
    let sourceFileName: string
    let inspectedHostId: ExecutionHostId
    try {
      if (scriptKind === 'issueCommand') {
        // Repo-provided commands need trust; untracked user overrides do not. Pass hostId to disambiguate same-ID repos, as checkRuntimeHooks does.
        // A launch is a user act: it may start the repo's stopped WSL distro.
        inspectedHostId = hookRepoOwnerHostId(state, repoId, hostId, runtimeOwnerEnvironmentId)
        const result = await readRuntimeIssueCommand(inspectedHostId, repoId, {
          wakeWslDistro: true
        })
        if (isUserOwnedIssueCommand(result)) {
          return RUN_ANY
        }
        if (result.status === 'error') {
          return skipHookApproval('inspection-failed')
        }
        if (result.source === 'none') {
          return RUN_ANY
        }
        scriptContent = getIssueCommandTrustContent(result)
        sourceFileName = getIssueCommandTrustSourceName(result)
      } else {
        const repo = findHookRepo(state, repoId, hostId)
        const localScript = repo?.hookSettings?.scripts?.[scriptKind]?.trim()
        const sourcePolicy = resolveHookCommandSourcePolicy(
          repo?.hookSettings?.commandSourcePolicy,
          {
            hasLocalScript: Boolean(localScript)
          }
        )
        if (sourcePolicy === 'local-only') {
          return RUN_ANY
        }
        const group = state.projectGroups.find(
          (entry) => projectGroupHookTrustKey(entry) === repoId
        )
        inspectedHostId = group
          ? getRepoExecutionHostId(group)
          : hookRepoOwnerHostId(state, repoId, hostId, runtimeOwnerEnvironmentId)
        const options = scriptKind === 'setup' && createSource ? { createSource } : {}
        const result = group
          ? await checkRuntimeGroupHooks(inspectedHostId, group.id)
          : await checkRuntimeHooks(inspectedHostId, repoId, options)
        if (result.status === 'error') {
          return skipHookApproval('inspection-failed')
        }
        const yamlHooks = (result.hooks as OrcaHooks | null) ?? null
        // The same parse as the content below, so the prompt names the bytes it shows.
        sourceFileName = reportedRepoConfigFileName(yamlHooks?.configFileName)
        scriptContent =
          scriptKind === 'setup'
            ? getSetupTrustContent(yamlHooks)
            : scriptKind === 'vmRecipe'
              ? getVmRecipeTrustContent(yamlHooks)
              : (yamlHooks?.scripts?.[scriptKind] ?? '').trim()
      }
    } catch {
      // Fail closed: if we cannot inspect the script, we cannot trust it.
      return skipHookApproval('inspection-failed')
    }

    return confirmScriptContent(
      state,
      repoId,
      scriptKind,
      scriptContent,
      hostId,
      isCancelled,
      signal,
      undefined,
      context,
      inspectedHostId,
      undefined,
      sourceFileName
    )
  })
}
