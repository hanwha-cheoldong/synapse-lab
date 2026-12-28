import type { WikiHomeDocument } from '../../../../shared/wiki/wiki-home'
import { WIKI_STANDARD_FOLDERS } from '../../../../shared/wiki/wiki-settings'

export const WIKI_RECENT_LIMIT = 50

export type WikiRow = {
  kind: 'folder' | 'file'
  path: string
  name: string
  depth: number
  expanded: boolean
  modifiedAt: number
}

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** Visible tree rows: standard folders first, then other folders, then files. */
export function buildWikiTreeRows(
  folders: readonly string[],
  documents: readonly WikiHomeDocument[],
  collapsed: ReadonlySet<string>
): WikiRow[] {
  const children = new Map<string, Omit<WikiRow, 'depth' | 'expanded'>[]>()
  const add = (kind: WikiRow['kind'], path: string, modifiedAt: number): void => {
    const slash = path.lastIndexOf('/')
    const parent = slash === -1 ? '' : path.slice(0, slash)
    const list = children.get(parent) ?? []
    list.push({ kind, path, name: nameOf(path), modifiedAt })
    children.set(parent, list)
  }
  for (const path of folders) {
    add('folder', path, 0)
  }
  for (const document of documents) {
    add('file', document.path, document.modifiedAt)
  }
  const standard: readonly string[] = WIKI_STANDARD_FOLDERS
  const rank = (row: { kind: WikiRow['kind']; path: string }): number => {
    if (row.kind === 'file') {
      return standard.length + 1
    }
    const index = standard.indexOf(row.path.toLowerCase())
    return index === -1 ? standard.length : index
  }
  const rows: WikiRow[] = []
  const visit = (parent: string, depth: number): void => {
    const list = children.get(parent) ?? []
    list.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    for (const entry of list) {
      const expanded = entry.kind === 'folder' && !collapsed.has(entry.path)
      rows.push({ ...entry, depth, expanded })
      if (expanded) {
        visit(entry.path, depth + 1)
      }
    }
  }
  visit('', 0)
  return rows
}

export function buildWikiRecentRows(documents: readonly WikiHomeDocument[]): WikiRow[] {
  return documents
    .toSorted((a, b) => b.modifiedAt - a.modifiedAt)
    .slice(0, WIKI_RECENT_LIMIT)
    .map((document) => ({
      kind: 'file',
      path: document.path,
      name: nameOf(document.path),
      depth: 0,
      expanded: false,
      modifiedAt: document.modifiedAt
    }))
}
