import { translate } from '@/i18n/i18n'
import type {
  WikiFileChangePlan,
  WikiFileChangeResult,
  WikiLinkFailureReason
} from '../../../../../shared/wiki/wiki-file-change'

type Failure =
  | Extract<WikiFileChangePlan, { ok: false }>['reason']
  | Extract<WikiFileChangeResult, { ok: false }>['reason']

export function wikiFileChangeFailure(reason: Failure): string {
  switch (reason) {
    case 'disconnected':
      return translate('wiki.edit.error.disconnected', 'The wiki folder is no longer connected.')
    case 'not-found':
      return translate('wiki.file.error.notFound', 'The document can no longer be found.')
    case 'invalid':
      return translate('wiki.edit.error.invalid', 'This name cannot be used.')
    case 'exists':
      return translate('wiki.edit.error.exists', 'A document with this name already exists.')
    case 'conflict':
      return translate(
        'wiki.file.error.conflict',
        'This document has unsaved changes that conflict with the file. Open it and resolve that first.'
      )
    case 'changed':
      return translate(
        'wiki.file.error.changed',
        'The file changed outside the wiki, so nothing was done.'
      )
    case 'draft':
      return translate(
        'wiki.file.error.draft',
        'This document has unsaved changes. Try again and choose what to do with them.'
      )
    case 'trash-failed':
      return translate(
        'wiki.file.error.trash',
        'The document could not be moved to the Trash. It was not deleted.'
      )
    case 'expired':
      return translate('wiki.file.error.expired', 'This request is out of date. Start again.')
    case 'failed':
      return translate('wiki.file.error.failed', 'The change could not be completed.')
  }
}

export function wikiLinkFailure(reason: WikiLinkFailureReason): string {
  switch (reason) {
    case 'changed':
      return translate('wiki.file.linkFailure.changed', 'Changed outside the wiki')
    case 'draft':
      return translate('wiki.file.linkFailure.draft', 'Has unsaved changes')
    case 'not-utf8':
      return translate('wiki.file.linkFailure.encoding', 'Not a UTF-8 file')
    case 'too-large':
      return translate('wiki.file.linkFailure.tooLarge', 'Over 2 MB')
    case 'verify':
      return translate('wiki.file.linkFailure.verify', 'The link could not be rewritten safely')
    case 'failed':
      return translate('wiki.file.linkFailure.failed', 'Could not be saved')
  }
}
