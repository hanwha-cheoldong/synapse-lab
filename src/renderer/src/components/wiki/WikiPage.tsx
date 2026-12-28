import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookText, FilePlus, FolderOpen, Settings } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { getShowInFileManagerLabel } from '@/lib/files/os-open/local-file-manager-label'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { appStoreActions } from '@/store/actions'
import type { WikiHomeView } from '../../../../shared/wiki/wiki-home'
import { RailPage, RailPageBody } from '../rail-page/RailPage'
import { RailPageHeader, RailPageSecondaryButton } from '../rail-page/RailPageHeader'
import { wikiFolderProblem } from '../settings/wiki/wiki-settings-text'
import { Button } from '../ui/button'
import { useWikiHome, type WikiHomeState } from './use-wiki-home'
import { WikiDocumentPane } from './WikiDocumentPane'
import { WikiFileActionDialogs } from './file-actions/WikiFileActionDialogs'
import WikiEditorPane from './editing/WikiEditorPane'
import { WikiNavigator } from './WikiNavigator'
import { openWikiEdit } from './editing/wiki-edit-open'
import {
  currentWikiEditPath,
  requestWikiLeave,
  useWikiEditSession
} from './editing/wiki-edit-session'
import { useWikiEditRecovery } from './editing/use-wiki-edit-recovery'
import { WikiNewDocumentDialog } from './editing/WikiNewDocumentDialog'

function openWikiSettings(): void {
  appStoreActions.openSettingsTarget({ pane: 'wiki', repoId: null })
  appStoreActions.openSettingsPage()
}

function revealWikiFolder(): void {
  void window.api.wiki.reveal()
}

export default function WikiPage(): React.JSX.Element {
  const t = useTranslate()
  const state = useWikiHome(currentWikiEditPath())
  const [creating, setCreating] = useState(false)
  const { refresh, select } = state
  const editingPath = useWikiEditSession((edit) => edit.session?.path ?? null)
  useWikiEditRecovery(state.home, select)
  // The list and the preview are stale once an edit ends.
  const editedPath = useRef(editingPath)
  useEffect(() => {
    if (editedPath.current !== editingPath) {
      refresh()
      // Saving under another name moves the edit to a new document.
      if (editingPath !== null) {
        select(editingPath)
      }
    }
    editedPath.current = editingPath
  }, [editingPath, refresh, select])

  const selectDocument = useCallback(
    (path: string) => {
      if (useWikiEditSession.getState().session?.path === path) {
        select(path)
        return
      }
      void requestWikiLeave().then((done) => {
        if (done) {
          select(path)
        }
      })
    },
    [select]
  )
  const close = useCallback(() => {
    void requestWikiLeave().then((done) => {
      if (done) {
        appStoreActions.closeWikiPage()
      }
    })
  }, [])
  const startCreating = useCallback(() => {
    void requestWikiLeave().then((done) => {
      if (done) {
        setCreating(true)
      }
    })
  }, [])
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target
      if (event.key !== 'Escape' || event.defaultPrevented || isImeOwnedKeyboardEvent(event)) {
        return
      }
      // Escape belongs to the editor while the caret is in it.
      if (target instanceof Element && target.closest('[data-wiki-editor]')) {
        return
      }
      if (
        target === window.document.body ||
        (target instanceof Node && rootRef.current?.contains(target))
      ) {
        event.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close])

  const home = state.home
  const ready = home?.status === 'ready'
  const revealLabel = getShowInFileManagerLabel(window.api.platform.get().platform, t)
  const settingsLabel = t('wiki.home.settings', 'Wiki settings')
  return (
    <RailPage>
      <div ref={rootRef} className="flex min-h-0 flex-1 flex-col">
        <RailPageHeader
          title={t('wiki.home.title', 'Wiki')}
          meta={
            home?.rootLabel
              ? t('wiki.home.folder', 'Wiki folder: {{path}}', { path: home.rootLabel })
              : null
          }
          metaTitle={home?.rootLabel ?? undefined}
          close={{
            label: t('wiki.home.close', 'Close wiki'),
            tooltip: t('wiki.home.close', 'Close wiki'),
            onClose: close
          }}
          actions={
            <>
              {ready ? (
                <RailPageSecondaryButton
                  icon={<FilePlus className="size-4" />}
                  label={t('wiki.edit.new.title', 'New document')}
                  aria-label={t('wiki.edit.new.title', 'New document')}
                  onClick={startCreating}
                />
              ) : null}
              {ready ? (
                <RailPageSecondaryButton
                  icon={<FolderOpen className="size-4" />}
                  label={revealLabel}
                  aria-label={revealLabel}
                  onClick={revealWikiFolder}
                />
              ) : null}
              <RailPageSecondaryButton
                icon={<Settings className="size-4" />}
                label={settingsLabel}
                aria-label={settingsLabel}
                onClick={openWikiSettings}
              />
            </>
          }
        />
        <RailPageBody>
          <WikiPageBody state={state} onSelect={selectDocument} onCreate={startCreating} />
          <p className="shrink-0 border-t border-border px-(--rail-page-gutter) py-2 text-xs text-muted-foreground">
            {t(
              'wiki.home.botAccess',
              'A CoBot with file permission can open the wiki folder directly.'
            )}
          </p>
        </RailPageBody>
      </div>
      <WikiFileActionDialogs
        onChanged={(from, to) => {
          refresh()
          if (state.selectedPath === from) {
            select(to)
          }
        }}
      />
      {creating ? (
        <WikiNewDocumentDialog
          title={t('wiki.edit.new.title', 'New document')}
          onClose={() => setCreating(false)}
          onCreated={async (path) => {
            refresh()
            select(path)
            await openWikiEdit(path)
          }}
        />
      ) : null}
    </RailPage>
  )
}

function WikiPageBody({
  state,
  onSelect,
  onCreate
}: {
  state: WikiHomeState
  onSelect: (path: string) => void
  onCreate: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { home, failed } = state
  const session = useWikiEditSession((edit) => edit.session)
  const documentPaths = useMemo(() => new Set(home?.documents.map((entry) => entry.path)), [home])
  if (failed) {
    return (
      <WikiNotice
        title={t('wiki.home.failed', 'The wiki could not be read.')}
        detail={t('wiki.home.failedDetail', 'Open the wiki again to retry.')}
      />
    )
  }
  if (!home) {
    return <div className="flex-1" />
  }
  if (home.status !== 'ready') {
    return <WikiUnavailable home={home} />
  }
  // A recovered draft of a deleted document still needs its editor.
  if (home.documents.length === 0 && !session) {
    return (
      <WikiNotice
        title={t('wiki.home.empty', 'There are no documents yet')}
        detail={t(
          'wiki.home.emptyDetail',
          'Put .md or .txt files in this folder and they appear here.'
        )}
      >
        <Button onClick={onCreate}>{t('wiki.edit.new.title', 'New document')}</Button>
        <Button variant="outline" onClick={revealWikiFolder}>
          {getShowInFileManagerLabel(window.api.platform.get().platform, t)}
        </Button>
        <Button variant="outline" onClick={openWikiSettings}>
          {t('wiki.home.settings', 'Wiki settings')}
        </Button>
      </WikiNotice>
    )
  }
  return (
    <>
      {home.truncated ? (
        <p
          role="status"
          className="shrink-0 px-(--rail-page-gutter) py-1 text-xs text-muted-foreground"
        >
          {t(
            'wiki.home.truncated',
            'This folder is too large to list completely. The list is partial.'
          )}
        </p>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <WikiNavigator
          folders={home.folders}
          documents={home.documents}
          selectedPath={state.selectedPath}
          onSelect={onSelect}
        />
        {session && session.path === state.selectedPath ? (
          <WikiEditorPane
            session={session}
            documentPaths={documentPaths}
            onOpenDocument={onSelect}
          />
        ) : (
          <WikiDocumentPane
            selectedPath={state.selectedPath}
            document={state.document}
            documentPaths={documentPaths}
            listIsPartial={home.truncated}
            onOpenDocument={onSelect}
          />
        )}
      </div>
    </>
  )
}

function WikiUnavailable({ home }: { home: WikiHomeView }): React.JSX.Element {
  const t = useTranslate()
  const chooseAgain = (
    <Button onClick={openWikiSettings}>
      {t('wiki.home.chooseAgain', 'Choose again in wiki settings')}
    </Button>
  )
  if (home.status === 'unset') {
    return (
      <WikiNotice
        title={t('wiki.home.unset', 'No wiki folder is connected yet')}
        detail={t('wiki.home.unsetDetail', 'Choose a folder on this computer to start your wiki.')}
      >
        <Button onClick={openWikiSettings}>{t('wiki.home.settings', 'Wiki settings')}</Button>
      </WikiNotice>
    )
  }
  if (home.status === 'settings-unreadable') {
    return (
      <WikiNotice
        title={t('wiki.home.unreadableSettings', 'The saved wiki settings cannot be read')}
        detail={t('wiki.home.unreadableSettingsDetail', 'Reset them in wiki settings.')}
      >
        <Button onClick={openWikiSettings}>{t('wiki.home.settings', 'Wiki settings')}</Button>
      </WikiNotice>
    )
  }
  return (
    <WikiNotice
      title={
        home.status === 'missing'
          ? t('wiki.home.missing', 'The wiki folder cannot be found')
          : t('wiki.home.unavailable', 'The wiki folder cannot be opened')
      }
      detail={wikiFolderProblem(home.status) ?? ''}
    >
      {chooseAgain}
    </WikiNotice>
  )
}

function WikiNotice({
  title,
  detail,
  children
}: {
  title: string
  detail: string
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <BookText className="size-8 text-muted-foreground" aria-hidden />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{detail}</p>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  )
}
