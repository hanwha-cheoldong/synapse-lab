import { Ellipsis, FolderInput, Pencil, Trash2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useWikiEditSession } from '../editing/wiki-edit-session'
import { requestWikiFileAction } from './wiki-file-action-store'

export function WikiFileActionsMenu({ path }: { path: string }): React.JSX.Element {
  const t = useTranslate()
  const conflicted = useWikiEditSession(
    (state) => state.session?.path === path && state.session.conflict !== null
  )
  const label = t('wiki.file.menu', 'File actions')
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={label}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {conflicted ? (
          <DropdownMenuLabel className="max-w-56">
            {t('wiki.file.resolveFirst', 'Resolve the file conflict first.')}
          </DropdownMenuLabel>
        ) : null}
        <DropdownMenuItem
          disabled={conflicted}
          onSelect={() => requestWikiFileAction('rename', path)}
        >
          <Pencil />
          {t('wiki.file.rename', 'Rename')}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={conflicted}
          onSelect={() => requestWikiFileAction('move', path)}
        >
          <FolderInput />
          {t('wiki.file.move', 'Move')}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={conflicted}
          onSelect={() => requestWikiFileAction('delete', path)}
        >
          <Trash2 />
          {t('wiki.file.delete', 'Move to Trash')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
