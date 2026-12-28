import { ipcRenderer } from 'electron'
import type { WikiIncludeChange, WikiSettingsView } from '../../shared/wiki/wiki-settings'

export type WikiApi = {
  read: () => Promise<WikiSettingsView>
  chooseFolder: () => Promise<WikiSettingsView>
  disconnect: () => Promise<WikiSettingsView>
  setIncluded: (change: WikiIncludeChange) => Promise<WikiSettingsView>
  resetSettings: () => Promise<WikiSettingsView>
}

export const wikiApi: WikiApi = {
  read: () => ipcRenderer.invoke('wiki:read'),
  chooseFolder: () => ipcRenderer.invoke('wiki:chooseFolder'),
  disconnect: () => ipcRenderer.invoke('wiki:disconnect'),
  setIncluded: (change) => ipcRenderer.invoke('wiki:setIncluded', change),
  resetSettings: () => ipcRenderer.invoke('wiki:resetSettings')
}
