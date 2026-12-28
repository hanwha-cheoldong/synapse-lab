import { ipcRenderer } from 'electron'
import type { WikiDocumentView, WikiHomeView } from '../../shared/wiki/wiki-home'
import type { WikiIncludeChange, WikiSettingsView } from '../../shared/wiki/wiki-settings'

export type WikiApi = {
  read: () => Promise<WikiSettingsView>
  chooseFolder: () => Promise<WikiSettingsView>
  disconnect: () => Promise<WikiSettingsView>
  setIncluded: (change: WikiIncludeChange) => Promise<WikiSettingsView>
  resetSettings: () => Promise<WikiSettingsView>
  readHome: () => Promise<WikiHomeView>
  readDocument: (path: string) => Promise<WikiDocumentView>
  /** Opens the wiki folder. Resolves false when it is not connected. */
  reveal: () => Promise<boolean>
}

export const wikiApi: WikiApi = {
  read: () => ipcRenderer.invoke('wiki:read'),
  chooseFolder: () => ipcRenderer.invoke('wiki:chooseFolder'),
  disconnect: () => ipcRenderer.invoke('wiki:disconnect'),
  setIncluded: (change) => ipcRenderer.invoke('wiki:setIncluded', change),
  resetSettings: () => ipcRenderer.invoke('wiki:resetSettings'),
  readHome: () => ipcRenderer.invoke('wiki:readHome'),
  readDocument: (path) => ipcRenderer.invoke('wiki:readDocument', path),
  reveal: () => ipcRenderer.invoke('wiki:reveal')
}
