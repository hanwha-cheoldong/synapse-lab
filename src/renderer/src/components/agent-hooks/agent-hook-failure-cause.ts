import type { AgentHookInstallStatus } from '../../../../shared/agent-hook-listener/configuration/agent-hook-types'
import type { TuiAgent } from '../../../../shared/agent-launch/catalog/tui-agent'

/** Main's result for an agent, or only the agent when the edit itself did not save. */
export type FailedAgentHook = { agent: TuiAgent } & Partial<Omit<AgentHookInstallStatus, 'agent'>>

type FailureCause = 'parse' | 'read' | 'version' | 'permission' | 'disk_full' | 'not_found' | 'save'

const ERROR_CODE_CAUSES = new Map<string | undefined, FailureCause>([
  ['EACCES', 'permission'],
  ['EPERM', 'permission'],
  ['EROFS', 'permission'],
  ['ENOSPC', 'disk_full'],
  ['EDQUOT', 'disk_full']
])

export function failureCause(failed: FailedAgentHook): FailureCause | undefined {
  const { state, failureKind, skipReason, errorCode } = failed
  if (!state) {
    return 'save'
  }
  if (failureKind === 'parse' || failureKind === 'read' || failureKind === 'version') {
    return failureKind
  }
  return skipReason === 'cli_not_found' ? 'not_found' : ERROR_CODE_CAUSES.get(errorCode)
}
