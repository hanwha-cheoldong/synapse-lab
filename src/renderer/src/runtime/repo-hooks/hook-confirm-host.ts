import type { AppState } from '@/store/types'
import { projectGroupHookTrustKey } from '../../../../shared/workspace-setup/hooks/workspace-hook-owner'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { hookRepoOwnerHostId } from './hook-owner-resolution'

export function resolveConfirmHostId(
  state: AppState,
  repoId: string,
  hostId?: ExecutionHostId,
  inspectedHostId?: ExecutionHostId
): ExecutionHostId | null {
  const explicit = inspectedHostId ?? hostId
  if (explicit) {
    return explicit
  }
  const group = state.projectGroups.find((entry) => projectGroupHookTrustKey(entry) === repoId)
  try {
    return group ? getRepoExecutionHostId(group) : hookRepoOwnerHostId(state, repoId)
  } catch {
    return null
  }
}
