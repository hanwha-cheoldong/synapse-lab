import { useAppStore } from '@/store'
import { getLineageGroupKey } from '../../../../shared/sidebar-list/sections/group-keys'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'

/** Starts newly made starter bots folded; a bot that already existed keeps the owner's fold. */
export function foldNewStarterBots(
  bots: readonly { id: string; folderWorkspaceId: string }[],
  starterIds: readonly string[],
  idsBefore: ReadonlySet<string>
): void {
  const made = bots.filter((bot) => starterIds.includes(bot.id) && !idsBefore.has(bot.id))
  if (made.length === 0) {
    return
  }
  const { collapsedGroups, setCollapsedGroups } = useAppStore.getState()
  const keys = made.map((bot) => getLineageGroupKey(folderWorkspaceKey(bot.folderWorkspaceId)))
  setCollapsedGroups(new Set([...collapsedGroups, ...keys]))
}
