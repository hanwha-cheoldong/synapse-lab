import { translate } from '@/i18n/i18n'
import type { WikiSettingsView } from '../../../../../shared/wiki/wiki-settings'
import { Button } from '../../ui/button'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { useWikiSettings } from './use-wiki-settings'
import {
  buildWikiTree,
  countIncludedFiles,
  countListedFiles,
  findMissingSelections
} from './wiki-include-tree'
import { WikiIncludeTree } from './WikiIncludeTree'
import { wikiFolderProblem, wikiSkippedReason } from './wiki-settings-text'

type Run = ReturnType<typeof useWikiSettings>['run']

export function WikiSettingsPane(): React.JSX.Element {
  const { view, busy, failed, run } = useWikiSettings()
  return (
    <div className="space-y-6">
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {translate('settings.wiki.requestFailed', 'The wiki settings request failed. Try again.')}
        </p>
      ) : null}
      {view ? <WikiSettingsContent view={view} busy={busy} run={run} /> : null}
    </div>
  )
}

function WikiSettingsContent({
  view,
  busy,
  run
}: {
  view: WikiSettingsView
  busy: boolean
  run: Run
}): React.JSX.Element {
  const choose = (): void => void run(() => window.api.wiki.chooseFolder())
  if (view.status === 'settings-unreadable') {
    return (
      <SettingsGroup bodyClassName="py-4">
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-destructive">
            {translate(
              'settings.wiki.unreadableSettings',
              'The saved wiki settings cannot be read, so nothing is sent to external AI. Reset them to set up the wiki again. Your documents are not touched.'
            )}
          </p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => window.api.wiki.resetSettings())}
          >
            {translate('settings.wiki.reset', 'Reset wiki settings')}
          </Button>
        </div>
      </SettingsGroup>
    )
  }
  if (!view.rootPath) {
    return (
      <SettingsGroup bodyClassName="py-4">
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm">
            {translate(
              'settings.wiki.intro.what',
              'The wiki keeps plans, decisions, work results and references as plain Markdown files, so you can find them again with their sources.'
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {translate(
              'settings.wiki.intro.where',
              'The files are stored in a folder on this computer that you choose, and any editor can open them. Existing files are not moved, renamed or changed. Nothing is included for external AI until you pick it.'
            )}
          </p>
          <Button disabled={busy} onClick={choose}>
            {translate('settings.wiki.chooseFolder', 'Choose or create a folder')}
          </Button>
        </div>
      </SettingsGroup>
    )
  }
  const problem = wikiFolderProblem(view.status)
  return (
    <>
      <SettingsGroup
        title={translate('settings.wiki.folder.title', 'Wiki folder')}
        description={translate(
          'settings.wiki.folder.description',
          'Changing or disconnecting the folder leaves its files where they are. A new folder starts with nothing included.'
        )}
        bodyClassName="py-4"
      >
        <div className="flex flex-col items-start gap-3">
          <p className="break-all font-mono text-xs">{view.rootPath}</p>
          {problem ? (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {problem ? (
              <Button disabled={busy} onClick={choose}>
                {translate('settings.wiki.reconnect', 'Reconnect')}
              </Button>
            ) : (
              <Button variant="outline" disabled={busy} onClick={choose}>
                {translate('settings.wiki.changeFolder', 'Change folder')}
              </Button>
            )}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void run(() => window.api.wiki.read())}
            >
              {translate('settings.wiki.refresh', 'Refresh')}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => void run(() => window.api.wiki.disconnect())}
            >
              {translate('settings.wiki.disconnect', 'Disconnect')}
            </Button>
          </div>
        </div>
      </SettingsGroup>
      {view.status === 'ready' ? <WikiIncludeSettings view={view} busy={busy} run={run} /> : null}
    </>
  )
}

function WikiIncludeSettings({
  view,
  busy,
  run
}: {
  view: WikiSettingsView
  busy: boolean
  run: Run
}): React.JSX.Element {
  const rootPath = view.rootPath ?? ''
  const setIncluded = (kind: 'folder' | 'file', path: string, included: boolean): void =>
    void run(() => window.api.wiki.setIncluded({ rootPath, kind, path, included }))
  const missing = findMissingSelections(view)
  return (
    <>
      <SettingsGroup
        title={translate('settings.wiki.include.title', 'Included for external AI')}
        description={translate(
          'settings.wiki.include.description',
          'Including a folder also includes its subfolders and files added later. Files at the top of the wiki folder are picked one by one.'
        )}
        bodyClassName="py-4"
      >
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm font-medium" aria-live="polite">
            {translate('settings.wiki.include.count', 'Included files: {{included}} of {{total}}', {
              included: countIncludedFiles(view),
              total: countListedFiles(view)
            })}
          </p>
          {view.truncated ? (
            <p className="text-xs text-muted-foreground">
              {translate(
                'settings.wiki.include.truncated',
                'This folder is too large to list completely. Counts and the list are partial.'
              )}
            </p>
          ) : null}
          <div className="scrollbar-sleek max-h-96 self-stretch overflow-y-auto">
            <WikiIncludeTree
              key={view.rootPath}
              nodes={buildWikiTree(view)}
              selection={view.selection}
              busy={busy}
              onToggle={(node, included) => setIncluded(node.kind, node.path, included)}
            />
          </div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              {translate(
                'settings.wiki.notice.history',
                'The change history folder (history) is never sent.'
              )}
            </li>
            <li>
              {translate(
                'settings.wiki.notice.parentNames',
                'When you pick single files, the names of the folders above them may be sent too.'
              )}
            </li>
            <li>
              {translate(
                'settings.wiki.notice.revoke',
                'Clearing a selection stops later requests. What was already sent cannot be taken back.'
              )}
            </li>
            <li>
              {translate(
                'settings.wiki.notice.typedTitles',
                'Links to documents that are not included are removed, but a title typed into the text is not filtered out.'
              )}
            </li>
            <li>
              {translate(
                'settings.wiki.notice.botAccess',
                'A CoBot with file permission can open the wiki folder directly. These choices do not stop that.'
              )}
            </li>
          </ul>
        </div>
      </SettingsGroup>
      {missing.length > 0 ? (
        <SettingsGroup
          title={translate('settings.wiki.missing.title', 'Not found')}
          description={translate(
            'settings.wiki.missing.description',
            'These choices are kept. Something that appears at the same path is included again.'
          )}
          bodyClassName="divide-y divide-border"
        >
          {missing.map((entry) => (
            <div key={`${entry.kind}:${entry.path}`} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">{entry.path}</span>
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                onClick={() => setIncluded(entry.kind, entry.path, false)}
              >
                {translate('settings.wiki.missing.remove', 'Remove')}
              </Button>
            </div>
          ))}
        </SettingsGroup>
      ) : null}
      {view.skipped.length > 0 ? (
        <SettingsGroup
          title={translate('settings.wiki.skipped.title', 'Skipped')}
          bodyClassName="divide-y divide-border"
        >
          {view.skipped.map((entry) => (
            <div key={entry.path} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{entry.path}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {wikiSkippedReason(entry.reason)}
              </span>
            </div>
          ))}
        </SettingsGroup>
      ) : null}
    </>
  )
}
