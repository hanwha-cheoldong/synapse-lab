import { withBotAvatarForHost } from '../../../shared/bot-avatar'
import { BOTS_MASCOTS_RUNTIME_CAPABILITY } from '../../../shared/bot-runtime-capabilities'
import type { ExecutionHostId } from '../../../shared/execution-host/execution-host'
import { botHostHas } from './bot-host-status'

/** Swaps a mascot `hostId` can't draw for its older stand-in before the params reach it. */
export function botAvatarParamsForHost<T extends { avatar?: string | null }>(
  hostId: ExecutionHostId,
  params: T
): T {
  return withBotAvatarForHost(params, botHostHas(hostId, BOTS_MASCOTS_RUNTIME_CAPABILITY))
}
