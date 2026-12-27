import type { WikiSendSelection } from './wiki-path-rules'

/** Folders the wiki creates on first use; they can be included before they exist. */
export const WIKI_STANDARD_FOLDERS = ['plans', 'notes', 'records', 'sources'] as const

export type WikiFolderStatus =
  | 'unset'
  | 'ready'
  | 'missing'
  | 'not-directory'
  | 'no-permission'
  | 'moved'
  | 'unavailable'
  | 'settings-unreadable'

export type WikiSkippedEntry = {
  path: string
  reason: 'unreadable' | 'link' | 'link-outside'
}

export type WikiSettingsView = {
  status: WikiFolderStatus
  rootPath: string | null
  selection: WikiSendSelection
  folders: string[]
  files: string[]
  skipped: WikiSkippedEntry[]
  /** The folder holds more than the listing limit. */
  truncated: boolean
}

export type WikiIncludeChange = {
  /** The folder the person was looking at; a change for another folder is dropped. */
  rootPath: string
  kind: 'folder' | 'file'
  path: string
  included: boolean
}
