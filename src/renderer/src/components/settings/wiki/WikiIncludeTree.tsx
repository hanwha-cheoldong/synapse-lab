import { useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import type { WikiSendSelection } from '../../../../../shared/wiki/wiki-path-rules'
import { Button } from '../../ui/button'
import { Checkbox } from '../../ui/checkbox'
import type { WikiTreeNode } from './wiki-include-tree'
import { wikiStandardFolderName } from './wiki-settings-text'

const PAGE = 200

type TreeProps = {
  nodes: WikiTreeNode[]
  selection: WikiSendSelection
  busy: boolean
  onToggle: (node: WikiTreeNode, included: boolean) => void
  /** Set below an included folder: everything there goes with it. */
  inherited?: boolean
  depth?: number
}

export function WikiIncludeTree({
  nodes,
  selection,
  busy,
  onToggle,
  inherited = false,
  depth = 0
}: TreeProps): React.JSX.Element {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [limit, setLimit] = useState(PAGE)
  return (
    <ul>
      {nodes.slice(0, limit).map((node) => {
        const chosen = (node.kind === 'folder' ? selection.folders : selection.files).includes(
          node.path
        )
        const checked = inherited || chosen
        const expanded = open.has(node.path)
        const title = depth === 0 ? wikiStandardFolderName(node) : node.name
        return (
          <li key={`${node.kind}:${node.path}`}>
            <div
              className="flex min-h-8 items-center gap-2 py-1 text-sm"
              style={{ paddingLeft: `${depth * 1.25}rem` }}
            >
              {node.kind === 'folder' && node.children.length > 0 ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-expanded={expanded}
                  aria-label={translate('settings.wiki.tree.toggle', 'Show what is in {{name}}', {
                    name: node.name
                  })}
                  onClick={() => {
                    const next = new Set(open)
                    if (!next.delete(node.path)) {
                      next.add(node.path)
                    }
                    setOpen(next)
                  }}
                >
                  {expanded ? <ChevronDown /> : <ChevronRight />}
                </Button>
              ) : (
                <span className="size-6 shrink-0" />
              )}
              <Checkbox
                checked={checked}
                disabled={busy || inherited}
                aria-label={translate('settings.wiki.tree.include', 'Include {{name}}', {
                  name: node.path
                })}
                onCheckedChange={(value) => onToggle(node, value === true)}
              />
              {node.kind === 'folder' ? (
                <Folder className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <FileText className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 truncate">{title}</span>
              {node.kind === 'folder' ? (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {node.planned
                    ? translate('settings.wiki.tree.planned', 'Not created yet')
                    : translate('settings.wiki.tree.fileCount', 'Files: {{count}}', {
                        count: node.fileCount
                      })}
                </span>
              ) : null}
            </div>
            {expanded ? (
              <WikiIncludeTree
                nodes={node.children}
                selection={selection}
                busy={busy}
                onToggle={onToggle}
                inherited={checked}
                depth={depth + 1}
              />
            ) : null}
          </li>
        )
      })}
      {nodes.length > limit ? (
        <li style={{ paddingLeft: `${depth * 1.25}rem` }}>
          <Button variant="link" size="xs" onClick={() => setLimit(limit + PAGE)}>
            {translate('settings.wiki.tree.more', 'Show more ({{count}} left)', {
              count: nodes.length - limit
            })}
          </Button>
        </li>
      ) : null}
    </ul>
  )
}
