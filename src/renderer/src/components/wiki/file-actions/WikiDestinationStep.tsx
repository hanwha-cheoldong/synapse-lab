import { useEffect, useId, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { WikiFileChangeRequest } from '../../../../../shared/wiki/wiki-file-change'
import { WIKI_STANDARD_FOLDERS } from '../../../../../shared/wiki/wiki-settings'
import { closeWikiFileAction } from './wiki-file-action-store'

/** Select items cannot have an empty value, so the wiki root has its own. */
const ROOT = '.'

export function WikiDestinationStep({
  action,
  path,
  dirty,
  busy,
  onEdit,
  onSubmit
}: {
  action: 'rename' | 'move'
  path: string
  dirty: boolean
  busy: boolean
  onEdit: () => void
  onSubmit: (change: WikiFileChangeRequest) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const slash = path.lastIndexOf('/')
  const currentFolder = slash === -1 ? '' : path.slice(0, slash)
  const [name, setName] = useState(() => path.slice(slash + 1).replace(/\.(?:md|txt)$/i, ''))
  const [folder, setFolder] = useState<string | null>(null)
  const [folders, setFolders] = useState<string[]>([])
  useEffect(() => {
    if (action === 'move') {
      void window.api.wiki.readHome().then((home) => setFolders(home.folders))
    }
  }, [action])
  const taken = new Set(folders.map((entry) => entry.toLowerCase()))
  const choices = [
    '',
    ...folders,
    ...WIKI_STANDARD_FOLDERS.filter((entry) => !taken.has(entry))
  ].filter((entry) => entry !== currentFolder)
  const ready = action === 'rename' ? name.trim() !== '' : folder !== null
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void onSubmit(
          action === 'rename'
            ? { action, path, name: name.trim() }
            : { action, path, folder: folder === ROOT ? '' : (folder ?? '') }
        )
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>
          {action === 'rename'
            ? t('wiki.file.newName', 'New name')
            : t('wiki.file.destination', 'Move to folder')}
        </Label>
        {action === 'rename' ? (
          <Input
            id={id}
            autoFocus
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              onEdit()
            }}
          />
        ) : (
          <Select
            value={folder ?? undefined}
            onValueChange={(value) => {
              setFolder(value)
              onEdit()
            }}
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue placeholder={t('wiki.file.pickFolder', 'Choose a folder')} />
            </SelectTrigger>
            <SelectContent>
              {choices.map((choice) => (
                <SelectItem key={choice || ROOT} value={choice || ROOT}>
                  {choice || t('wiki.edit.new.root', 'Wiki folder')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {dirty ? (
        <p className="text-xs text-muted-foreground">
          {t('wiki.file.saveFirst', 'This document has unsaved changes. They are saved first.')}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={closeWikiFileAction}>
          {t('wiki.edit.cancel', 'Cancel')}
        </Button>
        <Button type="submit" disabled={busy || !ready}>
          {dirty
            ? t('wiki.file.saveAndContinue', 'Save and continue')
            : t('wiki.file.continue', 'Continue')}
        </Button>
      </DialogFooter>
    </form>
  )
}
