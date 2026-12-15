import { useCallback, useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import CommentMarkdown, {
  type CommentMarkdownExtension
} from '@/components/comment-markdown/CommentMarkdown'
import { frontmatterAsCodeBlock } from '../../../../shared/markdown-translate/markdown-translate-protect'
import type { TranslationResultContent } from '../../../../shared/markdown-translate/markdown-translate-types'

type TranslationResultBridge = {
  getContent: () => Promise<TranslationResultContent | null>
  onContent: (listener: (content: TranslationResultContent) => void) => () => void
  copy: () => Promise<boolean>
  close: () => Promise<void>
}

const COPIED_RESET_MS = 2_000

function isBridge(value: unknown): value is TranslationResultBridge {
  return (
    typeof value === 'object' &&
    value !== null &&
    'getContent' in value &&
    'onContent' in value &&
    'copy' in value &&
    'close' in value
  )
}

function bridge(): TranslationResultBridge {
  const value: unknown = Reflect.get(window, 'translationResult')
  if (!isBridge(value)) {
    throw new Error('Translation result bridge is unavailable.')
  }
  return value
}

// Images never load here: relative paths have no file context and remote ones would phone home.
const ALT_TEXT_ONLY: CommentMarkdownExtension = {
  remarkPlugins: [],
  sanitizeAttributes: {},
  components: {
    img: ({ alt }) => (alt ? <span className="italic text-muted-foreground">[{alt}]</span> : null)
  }
}

export function TranslationResultRoot(): React.JSX.Element | null {
  const [content, setContent] = useState<TranslationResultContent | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const stop = bridge().onContent((next) => {
      setContent(next)
      setCopied(false)
    })
    void bridge()
      .getContent()
      .then((initial) => initial && setContent(initial))
    return stop
  }, [])

  useEffect(() => {
    if (!copied) {
      return
    }
    const timer = setTimeout(() => setCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = useCallback(async () => {
    if (await bridge().copy()) {
      setCopied(true)
    }
  }, [])

  if (!content) {
    return null
  }
  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <header className="flex flex-shrink-0 items-center gap-2 border-b border-border px-3 py-1.5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{content.title}</h1>
        <button
          type="button"
          onClick={() => void copy()}
          className="flex flex-shrink-0 items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span aria-live="polite">{copied ? content.copiedLabel : content.copyLabel}</span>
        </button>
      </header>
      <main className="scrollbar-sleek min-h-0 flex-1 overflow-auto px-6 py-4 select-text">
        <CommentMarkdown
          content={frontmatterAsCodeBlock(content.markdown)}
          variant="document"
          extension={ALT_TEXT_ONLY}
          className="mx-auto max-w-3xl"
        />
      </main>
    </div>
  )
}
