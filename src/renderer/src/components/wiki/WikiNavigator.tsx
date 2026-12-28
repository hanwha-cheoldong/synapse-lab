import { useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react'
import { uiDateTimeFormat } from '@/i18n/ui-intl-formatters'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { WikiHomeDocument } from '../../../../shared/wiki/wiki-home'
import { wikiStandardFolderName } from '../settings/wiki/wiki-settings-text'
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group'
import { VirtualizedList } from '../ui/virtualized-list'
import { buildWikiRecentRows, buildWikiTreeRows, type WikiRow } from './wiki-navigator-rows'

const rowKey = (row: WikiRow): string => `${row.kind}:${row.path}`

export function WikiNavigator({
  folders,
  documents,
  selectedPath,
  onSelect
}: {
  folders: string[]
  documents: WikiHomeDocument[]
  selectedPath: string | null
  onSelect: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [tab, setTab] = useState<'folders' | 'recent'>('folders')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set())
  const [activeKey, setActiveKey] = useState<string | undefined>(undefined)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  // Set by a key press; the row takes focus once the list has mounted it.
  const pendingFocus = useRef<string | null>(null)
  const rows = useMemo(
    () =>
      tab === 'folders'
        ? buildWikiTreeRows(folders, documents, collapsed)
        : buildWikiRecentRows(documents),
    [tab, folders, documents, collapsed]
  )
  const tabbableKey = rows.some((row) => rowKey(row) === activeKey)
    ? activeKey
    : rows[0] && rowKey(rows[0])

  const moveTo = (row: WikiRow | undefined): void => {
    if (row) {
      pendingFocus.current = rowKey(row)
      setActiveKey(rowKey(row))
    }
  }
  const setExpanded = (path: string, expanded: boolean): void =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (expanded) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  const open = (row: WikiRow): void => {
    setActiveKey(rowKey(row))
    if (row.kind === 'folder') {
      setExpanded(row.path, !row.expanded)
    } else {
      onSelect(row.path)
    }
  }
  const onKeyDown = (event: React.KeyboardEvent, row: WikiRow): void => {
    const index = rows.findIndex((entry) => rowKey(entry) === rowKey(row))
    if (event.key === 'ArrowDown') {
      moveTo(rows[index + 1])
    } else if (event.key === 'ArrowUp') {
      moveTo(rows[index - 1])
    } else if (event.key === 'Home') {
      moveTo(rows[0])
    } else if (event.key === 'End') {
      moveTo(rows.at(-1))
    } else if (event.key === 'ArrowRight' && row.kind === 'folder') {
      if (row.expanded) {
        moveTo(rows[index + 1])
      } else {
        setExpanded(row.path, true)
      }
    } else if (event.key === 'ArrowLeft') {
      if (row.expanded) {
        setExpanded(row.path, false)
      } else {
        moveTo(rows.slice(0, index).findLast((entry) => entry.depth < row.depth))
      }
    } else {
      return
    }
    event.preventDefault()
  }

  const renderRow = (row: WikiRow): React.JSX.Element => {
    const key = rowKey(row)
    const selected = row.kind === 'file' && row.path === selectedPath
    return (
      <button
        key={key}
        type="button"
        role="treeitem"
        aria-level={row.depth + 1}
        aria-expanded={row.kind === 'folder' ? row.expanded : undefined}
        aria-selected={selected}
        data-current={selected ? 'true' : undefined}
        tabIndex={key === tabbableKey ? 0 : -1}
        ref={(element) => {
          if (element && pendingFocus.current === key) {
            pendingFocus.current = null
            element.focus()
          }
        }}
        onClick={() => open(row)}
        onKeyDown={(event) => onKeyDown(event, row)}
        className={cn(
          'flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          selected && 'bg-accent font-medium'
        )}
        style={{ paddingLeft: 8 + row.depth * 14 }}
      >
        {row.kind === 'folder' ? (
          <>
            {row.expanded ? (
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <Folder className="size-3.5 shrink-0 text-muted-foreground" />
          </>
        ) : (
          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className="min-w-0 flex-1 truncate" title={row.path}>
          {row.kind === 'folder' ? wikiStandardFolderName(row) : row.name}
        </span>
        {tab === 'recent' && row.modifiedAt > 0 ? (
          <span className="shrink-0 text-2xs text-muted-foreground">
            {uiDateTimeFormat({ month: 'short', day: 'numeric' }).format(row.modifiedAt)}
          </span>
        ) : null}
      </button>
    )
  }

  const listLabel = t('wiki.home.navigator.label', 'Wiki documents')
  return (
    <nav aria-label={listLabel} className="flex w-64 shrink-0 flex-col border-r border-border">
      <div className="p-2">
        <ToggleGroup
          type="single"
          variant="segmented-card"
          value={tab}
          onValueChange={(value) => {
            if (value === 'folders' || value === 'recent') {
              setTab(value)
            }
          }}
        >
          <ToggleGroupItem value="folders">
            {t('wiki.home.navigator.folders', 'Folders')}
          </ToggleGroupItem>
          <ToggleGroupItem value="recent">
            {t('wiki.home.navigator.recent', 'Recent')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div
        ref={setScroller}
        role="tree"
        aria-label={listLabel}
        className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-2 pb-2"
      >
        <VirtualizedList
          rows={rows}
          getRowKey={rowKey}
          renderRow={renderRow}
          scrollElement={scroller}
          estimateRowHeightPx={28}
          activeRowKey={activeKey}
          revealActiveRowOnKeyChangeOnly
          fixedRowHeight
        />
      </div>
    </nav>
  )
}
