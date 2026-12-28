import { Node, type AnyExtension, type NodeViewRendererProps } from '@tiptap/core'
import { translate } from '@/i18n/i18n'

/** Never loads an image: a remote one can report that a document was read. */
export function withImagesAsLinks(extensions: AnyExtension[]): AnyExtension[] {
  return extensions.map((extension) =>
    extension instanceof Node && extension.name === 'image'
      ? extension.extend({
          // The view draws once without node views, so the plain rendering must not load either.
          parseHTML() {
            return [{ tag: 'img[data-image-src]', getAttrs: readImageSource }]
          },
          renderHTML({ HTMLAttributes: { src, ...attributes } }) {
            return ['img', { ...attributes, 'data-image-src': src }]
          },
          addNodeView() {
            return ({ node }) => createRichMarkdownImageLinkView(node.attrs)
          }
        })
      : extension
  )
}

function readImageSource(element: HTMLElement): { src: string | null } {
  return { src: element.getAttribute('data-image-src') }
}

function createRichMarkdownImageLinkView(attrs: NodeViewRendererProps['node']['attrs']): {
  dom: HTMLElement
} {
  const src = typeof attrs.src === 'string' ? attrs.src : ''
  const alt = typeof attrs.alt === 'string' && attrs.alt ? attrs.alt : src
  const text = translate('wiki.home.document.image', 'Image: {{name}}', { name: alt })
  if (!/^https?:\/\//i.test(src)) {
    const dom = document.createElement('span')
    dom.className = 'text-muted-foreground'
    dom.textContent = `[${text}]`
    return { dom }
  }
  const dom = document.createElement('a')
  dom.setAttribute('href', src)
  dom.className = 'underline underline-offset-2'
  dom.textContent = text
  return { dom }
}
