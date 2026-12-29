import { translate } from '@/i18n/i18n'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import { saveFolders } from '../bots/folders/bot-folder-storage'
import { botSidebarEntryKey } from '../bots/hosts/bot-sidebar-entry-keys'
import {
  folderNameKey,
  moveToFolder,
  type BotFolder,
  type FolderLayout
} from '../bots/folders/bot-sidebar-folders'

export const ONBOARDING_STARTER_BOT_FOLDER_ID = 'starter-mobile-dev'
export const ONBOARDING_STARTER_BOT_FOLDER_ICON = 'SmartphoneCode'

export function addStarterEntriesToFolder(
  layout: FolderLayout,
  entryKeys: readonly string[],
  folderName: string
): FolderLayout {
  if (entryKeys.length === 0) {
    return layout
  }
  const nameKey = folderNameKey(folderName)
  const existing =
    layout.folders.find((folder) => folder.id === ONBOARDING_STARTER_BOT_FOLDER_ID) ??
    layout.folders.find((folder) => folderNameKey(folder.name) === nameKey)
  const otherKeys = new Set(
    layout.folders.filter((folder) => folder !== existing).flatMap((folder) => folder.keys)
  )
  const existingKeys = new Set(existing?.keys ?? [])
  const toAdd = entryKeys.filter((key) => !otherKeys.has(key) && !existingKeys.has(key))
  if (existing) {
    return toAdd.length > 0 ? moveToFolder(layout, toAdd, { folder: existing.id }) : layout
  }
  const next: BotFolder = {
    id: ONBOARDING_STARTER_BOT_FOLDER_ID,
    name: folderName.trim(),
    icon: ONBOARDING_STARTER_BOT_FOLDER_ICON,
    folded: false,
    keys: []
  }
  const withFolder: FolderLayout = { ...layout, folders: [next, ...layout.folders] }
  return toAdd.length > 0 ? moveToFolder(withFolder, toAdd, { folder: next.id }) : withFolder
}

export async function placeStarterEntriesInFolder(
  hostId: ExecutionHostId,
  botIds: readonly string[],
  groupId?: string
): Promise<void> {
  const entryKeys = [...botIds, ...(groupId ? [groupId] : [])].map((id) =>
    botSidebarEntryKey({ hostId, id })
  )
  if (entryKeys.length === 0) {
    return
  }
  const folderName = translate('components.onboarding.starterBots.folderName', 'Mobile Development')
  try {
    await saveFolders((layout) => addStarterEntriesToFolder(layout, entryKeys, folderName), {
      recoverOnCreate: true
    })
  } catch {
    // Folder placement must not block starter bots or onboarding completion.
  }
}
