import type { ActivateMarkdownLink } from '../links/rich-markdown-editor-click-routing'

/** Set by a surface outside the workspace editor, whose files no tab or workspace owns. */
export type RichMarkdownEditorHost = {
  activateLink: ActivateMarkdownLink
  /** Replaces inserting an image file, which needs a workspace to write into. */
  pickImage: () => void
}
