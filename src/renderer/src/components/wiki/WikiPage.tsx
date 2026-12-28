import { useEffect, useMemo, useRef } from 'react'
import { BookText, FolderOpen, Settings } from 'lucide-react'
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
import { WikiNavigator } from './WikiNavigator'

function openWikiSettings(): void {
  appStoreActions.openSettingsTarget({ pane: 'wiki', repoId: null })
  appStoreActions.openSettingsPage()
}

function revealWikiFolder(): void {
  void window.api.wiki.reveal()
}

export default function WikiPage(): React.JSX.Element {
  const t = useTranslate()
  const state = useWikiHome()
  const close = appStoreActions.closeWikiPage
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target
      if (event.key !== 'Escape' || event.defaultPrevented || isImeOwnedKeyboardEvent(event)) {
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
          <WikiPageBody state={state} />
          <p className="shrink-0 border-t border-border px-(--rail-page-gutter) py-2 text-xs text-muted-foreground">
            {t(
              'wiki.home.botAccess',
              'A CoBot with file permission can open the wiki folder directly.'
            )}
          </p>
        </RailPageBody>
      </div>
    </RailPage>
  )
}

function WikiPageBody({ state }: { state: WikiHomeState }): React.JSX.Element {
  const t = useTranslate()
  const { home, failed } = state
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
  if (home.documents.length === 0) {
    return (
      <WikiNotice
        title={t('wiki.home.empty', 'There are no documents yet')}
        detail={t(
          'wiki.home.emptyDetail',
          'Put .md or .txt files in this folder and they appear here.'
        )}
      >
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
          onSelect={state.select}
        />
        <WikiDocumentPane
          selectedPath={state.selectedPath}
          document={state.document}
          documentPaths={documentPaths}
          onOpenDocument={state.select}
        />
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
