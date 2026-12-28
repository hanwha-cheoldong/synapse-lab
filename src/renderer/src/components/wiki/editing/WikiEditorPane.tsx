import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { Button } from '@/components/ui/button'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { WikiFileActionsMenu } from '../file-actions/WikiFileActionsMenu'
import WikiRichEditor from './WikiRichEditor'
import WikiSourceEditor from './WikiSourceEditor'
import { wikiRichBlockedReason } from './wiki-rich-availability'
import {
  checkWikiDisk,
  isWikiSessionDirty,
  requestWikiLeave,
  requestWikiSave,
  setWikiMode,
  showWikiChanges,
  useWikiEditSession,
  wikiEditorKey,
  type WikiEditSession
} from './wiki-edit-session'

const DISK_CHECK_MS = 2000

export default function WikiEditorPane({
  session,
  documentPaths,
  onOpenDocument
}: {
  session: WikiEditSession
  documentPaths: ReadonlySet<string>
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const saving = useWikiEditSession((state) => state.saving)
  const dirty = isWikiSessionDirty(session)
  const isMac = navigator.userAgent.includes('Mac')
  // Judged when the mode or document changes; typing alone must not rescan the whole document.
  const scanKey = `${session.mode}:${wikiEditorKey(session)}`
  const [scan, setScan] = useState(() => ({ key: scanKey, content: session.content }))
  if (scan.key !== scanKey) {
    setScan({ key: scanKey, content: session.content })
  }
  const blocked = useMemo(
    () => wikiRichBlockedReason(scan.content, session.format),
    [scan.content, session.format]
  )

  useEffect(() => {
    const check = (): void => {
      void checkWikiDisk().catch((error) => console.error('[wiki] disk check failed', error))
    }
    const stop = installWindowVisibilityInterval({ run: check, intervalMs: DISK_CHECK_MS })
    window.addEventListener('focus', check)
    return () => {
      stop()
      window.removeEventListener('focus', check)
    }
  }, [session.path])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const mod = isMac ? event.metaKey : event.ctrlKey
      // The rich editor saves by itself and marks the key as handled.
      const save = mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's'
      if (save && !event.defaultPrevented) {
        event.preventDefault()
        void requestWikiSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isMac])

  const sourceLabel = t('wiki.edit.mode.source', 'Source')
  return (
    <section
      data-wiki-editor
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      aria-label={t('wiki.edit.label', 'Document editor')}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={session.path}>
          {session.path.slice(session.path.lastIndexOf('/') + 1)}
        </h2>
        <span role="status" className="text-xs text-muted-foreground">
          {dirty ? t('wiki.edit.unsaved', 'Not saved') : t('wiki.edit.saved', 'Saved')}
        </span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={session.mode}
          aria-label={t('wiki.edit.mode.label', 'Editing mode')}
          onValueChange={(mode) => {
            if (mode === 'source' || mode === 'rich') {
              setWikiMode(mode)
            }
          }}
        >
          <ToggleGroupItem value="source">{sourceLabel}</ToggleGroupItem>
          <ToggleGroupItem value="rich" disabled={blocked !== null}>
            {t('wiki.edit.mode.rich', 'Rich text')}
          </ToggleGroupItem>
        </ToggleGroup>
        <Button variant="outline" size="sm" disabled={!dirty} onClick={showWikiChanges}>
          {t('wiki.edit.showChanges', 'Show changes')}
        </Button>
        <Button size="sm" disabled={!dirty || saving} onClick={() => void requestWikiSave()}>
          {t('wiki.edit.save', 'Save')}
          <ShortcutKeyCombo keys={isMac ? ['⌘', 'S'] : ['Ctrl', 'S']} size="compact" onFill />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void requestWikiLeave()}>
          {t('wiki.edit.finish', 'Done editing')}
        </Button>
        <WikiFileActionsMenu path={session.path} />
      </div>
      {blocked ? (
        <p className="shrink-0 border-b border-border px-4 py-1.5 text-xs text-muted-foreground">
          {blocked}
        </p>
      ) : null}
      {session.recovered ? (
        <p role="status" className="shrink-0 border-b border-border bg-muted px-4 py-2 text-xs">
          {t('wiki.edit.recovered', 'Unsaved changes from earlier were restored.')}
        </p>
      ) : null}
      {session.conflict ? (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-3 border-b border-border bg-muted px-4 py-2 text-xs"
        >
          <span className="min-w-0 flex-1">
            {session.conflict.disk === null
              ? t('wiki.edit.conflict.deletedTitle', 'The file was deleted')
              : t('wiki.edit.conflict.title', 'The file changed outside the wiki')}
          </span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => useWikiEditSession.setState({ conflictOpen: true })}
          >
            {t('wiki.edit.conflict.compare', 'Compare')}
          </Button>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col">
        {session.mode === 'rich' && (blocked === null || dirty) ? (
          <WikiRichEditor
            key={wikiEditorKey(session)}
            session={session}
            documentPaths={documentPaths}
            onOpenDocument={onOpenDocument}
          />
        ) : (
          <WikiSourceEditor
            key={wikiEditorKey(session)}
            editorKey={wikiEditorKey(session)}
            base={session.base}
            content={session.content}
            label={sourceLabel}
          />
        )}
      </div>
    </section>
  )
}
