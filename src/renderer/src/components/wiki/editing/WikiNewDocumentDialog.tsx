import { useId, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  isValidNewWikiPath,
  isValidWikiFileName,
  WIKI_NEW_DOCUMENT_FOLDERS
} from '../../../../../shared/wiki/wiki-editing'

/** Select items cannot have an empty value, so the wiki root has its own. */
const ROOT = '.'

/** Asks for a folder and a name. Without `content`, the document starts as its title. */
export function WikiNewDocumentDialog({
  title,
  content,
  onClose,
  onCreated
}: {
  title: string
  content?: string
  onClose: () => void
  onCreated: (path: string) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const folderId = useId()
  const nameId = useId()
  const [folders, setFolders] = useState<string[] | null>(null)
  const [folder, setFolder] = useState<string>('notes')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadFolders = (): void => {
    if (folders === null) {
      setFolders([])
      void window.api.wiki.readHome().then((home) => setFolders(home.folders))
    }
  }
  const choices = [...new Set([...WIKI_NEW_DOCUMENT_FOLDERS, ...(folders ?? [])])]

  const create = async (): Promise<void> => {
    const fileName = name.trim().replace(/\.md$/i, '')
    const path = `${folder === ROOT ? '' : `${folder}/`}${fileName}.md`
    if (!isValidWikiFileName(fileName) || !isValidNewWikiPath(path)) {
      setError(t('wiki.edit.error.invalid', 'This name cannot be used.'))
      return
    }
    setBusy(true)
    try {
      const home = await window.api.wiki.readHome()
      const result = home.rootKey
        ? await window.api.wiki.writeDocument({
            rootKey: home.rootKey,
            path,
            content: content ?? `# ${fileName}\n`,
            expected: null
          })
        : null
      if (result?.ok) {
        onClose()
        await onCreated(path)
        return
      }
      setError(
        result?.reason === 'exists'
          ? t('wiki.edit.error.exists', 'A document with this name already exists.')
          : result?.reason === 'invalid'
            ? t('wiki.edit.error.invalid', 'This name cannot be used.')
            : t('wiki.edit.error.failed', 'The document could not be saved.')
      )
    } catch (failure) {
      console.error('[wiki] create failed', failure)
      setError(t('wiki.edit.error.failed', 'The document could not be saved.'))
    }
    setBusy(false)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={loadFolders}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t('wiki.edit.new.description', 'A .md file is created in the wiki folder.')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void create()
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={folderId}>{t('wiki.edit.new.folder', 'Folder')}</Label>
            <Select value={folder} onValueChange={setFolder}>
              <SelectTrigger id={folderId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ROOT}>{t('wiki.edit.new.root', 'Wiki folder')}</SelectItem>
                {choices.map((choice) => (
                  <SelectItem key={choice} value={choice}>
                    {choice}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={nameId}>{t('wiki.edit.new.name', 'Name')}</Label>
            <Input
              id={nameId}
              autoFocus
              value={name}
              aria-invalid={error !== null}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
            />
            {error ? (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('wiki.edit.cancel', 'Cancel')}
            </Button>
            <Button type="submit" disabled={busy || name.trim() === ''}>
              {t('wiki.edit.new.create', 'Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
