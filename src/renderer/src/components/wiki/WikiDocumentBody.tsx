import { useCallback, useMemo } from 'react'
import { Unlink } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { resolveWikiLinkTarget } from '../../../../shared/wiki/wiki-link-target'
import { wikiSearchCopy } from '../../../../shared/wiki/wiki-path-rules'
import type { CommentMarkdownExtension } from '../comment-markdown/CommentMarkdown'
import { markdownNodeDirection } from '../comment-markdown/markdown-text-direction'
import { CommentMarkdownAsync } from '../comment-markdown/comment-markdown-lazy'
import { isBrokenWikiLink } from './file-actions/wiki-broken-link'

export function WikiDocumentBody({
  path,
  format,
  body,
  documentPaths,
  listIsPartial,
  onOpenDocument
}: {
  path: string
  format: 'markdown' | 'text'
  body: string
  documentPaths: ReadonlySet<string>
  listIsPartial: boolean
  onOpenDocument: (path: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const onLinkClick = useCallback(
    (event: React.MouseEvent<HTMLElement>, href: string | undefined): void => {
      // The page never navigates by itself; every link is opened here or not at all.
      event.preventDefault()
      if (event.button !== 0 || !href) {
        return
      }
      const target = resolveWikiLinkTarget(path, href)
      if (target === 'external') {
        openAppHttpLink(href, { localSource: true, event })
      } else if (target !== 'anchor') {
        const linked = target.path && wikiSearchCopy(target.path)
        if (linked && documentPaths.has(linked)) {
          onOpenDocument(linked)
        } else {
          toast.error(
            t('wiki.home.document.brokenLink', 'This link does not lead to a wiki document.')
          )
        }
      }
    },
    [path, documentPaths, onOpenDocument, t]
  )

  // Images are never fetched: a remote one can report that a document was read, a local one is not served.
  const extension = useMemo<CommentMarkdownExtension>(
    () => ({
      remarkPlugins: [],
      sanitizeAttributes: {},
      components: {
        img: ({ alt, src }) => {
          const label = alt || (typeof src === 'string' ? src : '')
          const text = t('wiki.home.document.image', 'Image: {{name}}', { name: label })
          return typeof src === 'string' && /^https?:\/\//i.test(src) ? (
            <a
              href={src}
              className="underline underline-offset-2"
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                openAppHttpLink(src, { localSource: true, event })
              }}
              onAuxClick={(event) => event.preventDefault()}
            >
              {text}
            </a>
          ) : (
            <span className="text-muted-foreground">[{text}]</span>
          )
        },
        source: () => null,
        a: ({ node, href, children }) => {
          const broken = isBrokenWikiLink(path, href ?? '', documentPaths, listIsPartial)
          const label = t('wiki.file.brokenLink', 'Broken link')
          return (
            <a
              dir={markdownNodeDirection(node)}
              href={href || undefined}
              title={broken ? label : undefined}
              className={
                broken
                  ? 'text-destructive underline decoration-dashed underline-offset-2'
                  : 'text-foreground/80 underline underline-offset-2 hover:text-foreground'
              }
              onClick={(event) => {
                event.stopPropagation()
                onLinkClick(event, href)
              }}
              onAuxClick={(event) => event.preventDefault()}
            >
              {children}
              {broken ? (
                <>
                  <Unlink className="ml-0.5 inline size-3 align-baseline" aria-hidden />
                  <span className="sr-only"> ({label})</span>
                </>
              ) : null}
            </a>
          )
        }
      }
    }),
    [t, path, documentPaths, listIsPartial, onLinkClick]
  )

  if (format === 'text') {
    return <pre className="font-mono text-xs whitespace-pre-wrap">{body}</pre>
  }

  return (
    <CommentMarkdownAsync
      variant="document"
      className="text-sm"
      content={body}
      extension={extension}
      onLinkClick={onLinkClick}
    />
  )
}
