import { translate } from '@/i18n/i18n'
import type { WikiFolderStatus, WikiSkippedEntry } from '../../../../../shared/wiki/wiki-settings'
import type { WikiTreeNode } from './wiki-include-tree'

export function wikiStandardFolderName(node: Pick<WikiTreeNode, 'kind' | 'path' | 'name'>): string {
  const names: Record<string, string> = {
    plans: translate('settings.wiki.folders.plans', 'Plans'),
    notes: translate('settings.wiki.folders.notes', 'Notes'),
    records: translate('settings.wiki.folders.records', 'Work records'),
    sources: translate('settings.wiki.folders.sources', 'Source material')
  }
  const label = node.kind === 'folder' ? names[node.path.toLowerCase()] : undefined
  return label ? `${label} (${node.name})` : node.name
}

export function wikiFolderProblem(status: WikiFolderStatus): string | null {
  switch (status) {
    case 'missing':
      return translate(
        'settings.wiki.problem.missing',
        'The folder cannot be found. It may have been moved or deleted, or its drive is not connected.'
      )
    case 'not-directory':
      return translate('settings.wiki.problem.notDirectory', 'This path is no longer a folder.')
    case 'no-permission':
      return translate(
        'settings.wiki.problem.noPermission',
        'Synapse Lab does not have permission to read this folder. Check the folder permissions, then reconnect.'
      )
    case 'moved':
      return translate(
        'settings.wiki.problem.moved',
        'This path now leads to a different place. Choose the folder again.'
      )
    case 'unavailable':
      return translate('settings.wiki.problem.unavailable', 'The folder cannot be read right now.')
    case 'unset':
    case 'ready':
    case 'settings-unreadable':
      return null
  }
}

export function wikiSkippedReason(reason: WikiSkippedEntry['reason']): string {
  switch (reason) {
    case 'unreadable':
      return translate('settings.wiki.skipped.unreadable', 'Cannot be read')
    case 'link':
      return translate('settings.wiki.skipped.link', 'Shortcut, not listed')
    case 'link-outside':
      return translate('settings.wiki.skipped.linkOutside', 'Shortcut leaving the wiki folder')
  }
}
