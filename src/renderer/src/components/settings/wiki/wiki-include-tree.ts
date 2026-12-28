import { isWikiHistoryPath, isWikiPathSendable } from '../../../../../shared/wiki/wiki-path-rules'
import {
  WIKI_STANDARD_FOLDERS,
  type WikiSettingsView
} from '../../../../../shared/wiki/wiki-settings'

export type WikiTreeNode = {
  kind: 'folder' | 'file'
  path: string
  name: string
  /** A standard folder that is not on disk yet. */
  planned: boolean
  /** Documents below a folder. */
  fileCount: number
  children: WikiTreeNode[]
}

export function buildWikiTree(view: WikiSettingsView): WikiTreeNode[] {
  const top: WikiTreeNode[] = []
  const folders = new Map<string, WikiTreeNode>()
  const add = (kind: WikiTreeNode['kind'], path: string, planned: boolean): WikiTreeNode => {
    const slash = path.lastIndexOf('/')
    const node = { kind, path, name: path.slice(slash + 1), planned, fileCount: 0, children: [] }
    const parent = slash === -1 ? undefined : folders.get(path.slice(0, slash))
    ;(parent ? parent.children : top).push(node)
    if (kind === 'folder') {
      folders.set(path, node)
    }
    return node
  }
  const onDisk = new Set(view.folders.map((path) => path.toLowerCase()))
  for (const name of WIKI_STANDARD_FOLDERS) {
    if (!onDisk.has(name)) {
      add('folder', name, true)
    }
  }
  for (const path of view.folders) {
    if (!isWikiHistoryPath(path)) {
      add('folder', path, false)
    }
  }
  for (const path of view.files) {
    if (isWikiHistoryPath(path)) {
      continue
    }
    add('file', path, false)
    const parts = path.split('/')
    for (let depth = 1; depth < parts.length; depth += 1) {
      const folder = folders.get(parts.slice(0, depth).join('/'))
      if (folder) {
        folder.fileCount += 1
      }
    }
  }
  const standardNames: readonly string[] = WIKI_STANDARD_FOLDERS
  // Standard folders first in their usual order, then other folders, then files.
  const rank = (node: WikiTreeNode): number => {
    const standard = standardNames.indexOf(node.path.toLowerCase())
    if (node.kind === 'file') {
      return WIKI_STANDARD_FOLDERS.length + 1
    }
    return standard === -1 ? WIKI_STANDARD_FOLDERS.length : standard
  }
  return top.sort((a, b) => rank(a) - rank(b))
}

/** Documents shown in the list; change history is not part of it. */
export function countListedFiles(view: WikiSettingsView): number {
  return view.files.filter((path) => !isWikiHistoryPath(path)).length
}

export function countIncludedFiles(view: WikiSettingsView): number {
  return view.files.filter((path) => isWikiPathSendable(path, view.selection)).length
}

/** Saved choices with nothing at that path now. They stay saved and apply again if it returns. */
export function findMissingSelections(
  view: WikiSettingsView
): { kind: 'folder' | 'file'; path: string }[] {
  // A partial listing cannot tell that something is gone.
  if (view.truncated) {
    return []
  }
  const folders = new Set<string>([...view.folders, ...WIKI_STANDARD_FOLDERS])
  const files = new Set(view.files)
  const hidden = (path: string): boolean =>
    view.skipped.some((entry) => path === entry.path || path.startsWith(`${entry.path}/`))
  return [
    ...view.selection.folders
      .filter((path) => !folders.has(path) && !hidden(path))
      .map((path) => ({ kind: 'folder' as const, path })),
    ...view.selection.files
      .filter((path) => !files.has(path) && !hidden(path))
      .map((path) => ({ kind: 'file' as const, path }))
  ]
}
