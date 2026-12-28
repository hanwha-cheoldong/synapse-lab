import React from 'react'
import { BookText } from 'lucide-react'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { HideSidebarMenu, SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME } from './sidebar-nav-controls'
import { shouldShowWikiButton } from './wiki-button-visibility'

export function SidebarWikiNavButton(): React.JSX.Element | null {
  const t = useTranslate()
  const shown = useAppStoreKey('settings', (settings) => shouldShowWikiButton(settings))
  const active = useAppStoreKey('activeView') === 'wiki'
  if (!shown) {
    return null
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          data-workspace-board-dismiss=""
          onClick={appStoreActions.openWikiPage}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium tracking-tight transition-colors',
            active
              ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
              : 'text-worktree-sidebar-foreground/60 hover:bg-worktree-sidebar-foreground/8'
          )}
        >
          <BookText
            className={cn('size-4 shrink-0', !active && SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME)}
            strokeWidth={active ? 2.25 : 1.75}
          />
          <span className="flex-1">{t('wiki.home.title', 'Wiki')}</span>
        </button>
      </ContextMenuTrigger>
      <HideSidebarMenu
        onHide={() => void appStoreActions.updateSettings({ showWikiButton: false })}
      />
    </ContextMenu>
  )
}
