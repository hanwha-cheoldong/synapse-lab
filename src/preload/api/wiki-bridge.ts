import { ipcRenderer } from 'electron'
import type {
  WikiDraft,
  WikiEditDocument,
  WikiWriteRequest,
  WikiWriteResult
} from '../../shared/wiki/wiki-editing'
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
  readForEdit: (path: string, knownVersion?: string) => Promise<WikiEditDocument>
  writeDocument: (request: WikiWriteRequest) => Promise<WikiWriteResult>
  /** Unsaved edits kept for the connected wiki folder. */
  readDrafts: () => Promise<WikiDraft[]>
  saveDraft: (draft: Omit<WikiDraft, 'updatedAt'>) => Promise<void>
  clearDraft: (key: Pick<WikiDraft, 'rootKey' | 'path'>) => Promise<void>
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
  reveal: () => ipcRenderer.invoke('wiki:reveal'),
  readForEdit: (path, knownVersion) =>
    ipcRenderer.invoke('wiki:readForEdit', { path, knownVersion }),
  writeDocument: (request) => ipcRenderer.invoke('wiki:writeDocument', request),
  readDrafts: () => ipcRenderer.invoke('wiki:readDrafts'),
  saveDraft: (draft) => ipcRenderer.invoke('wiki:saveDraft', draft),
  clearDraft: (key) => ipcRenderer.invoke('wiki:clearDraft', key)
}
