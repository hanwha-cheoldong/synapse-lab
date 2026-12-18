import { useAppStore } from '@/store/index'
import { resolveAgentSessionLaunchRoute } from '@/lib/agent-session/launch/routing/agent-session-launch-plan'

type LaunchRoute = ReturnType<typeof resolveAgentSessionLaunchRoute>
type LaunchAgent = Parameters<typeof resolveAgentSessionLaunchRoute>[1]['agent']

export function resolveQuickCreationLaunchRoute(args: {
  agent: LaunchAgent | null
  chosenRoute: LaunchRoute | undefined
  isGit: boolean
  repoId: string
  executionHostId: string | undefined
  prompt: string | null | undefined
  promptDelivery: 'draft' | 'auto-submit'
}): LaunchRoute | 'terminal-tui' {
  if (!args.agent) {
    return 'terminal-tui'
  }
  return (
    args.chosenRoute ??
    resolveAgentSessionLaunchRoute(useAppStore.getState(), {
      agent: args.agent,
      workspace: {
        kind: args.isGit ? 'git-worktree' : 'folder',
        repoId: args.repoId,
        executionHostId: args.executionHostId
      },
      prompt: args.prompt ?? undefined,
      promptDelivery: args.promptDelivery
    })
  )
}
