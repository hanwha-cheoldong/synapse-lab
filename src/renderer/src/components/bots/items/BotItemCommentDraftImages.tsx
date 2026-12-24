import type { ComponentProps } from 'react'
import { NativeChatImageAttachmentPreview } from '../../native-chat/attachments/chips/NativeChatImageAttachmentPreview'

type Preview = ComponentProps<typeof NativeChatImageAttachmentPreview>

export function BotItemCommentDraftImages({
  images,
  scopeKey,
  hostEnvironmentId,
  onRemove
}: {
  images: readonly Preview['attachment'][]
  scopeKey: string
  hostEnvironmentId: Preview['hostEnvironmentId']
  onRemove: Preview['onRemove']
}): React.JSX.Element | null {
  return images.length > 0 ? (
    // Two rows (fewer in a short pane), then they scroll; on the chip's and text's edge, rings and × in view.
    <div className="scrollbar-sleek mb-1.5 flex max-h-[min(128px,14cqh)] flex-wrap gap-2 -ml-0.5 overflow-y-auto pb-0.5 pl-0.5 pr-2 pt-2">
      {images.map((attachment, index) => (
        <NativeChatImageAttachmentPreview
          key={attachment.id}
          attachment={attachment}
          notesScopeKey={scopeKey}
          hostEnvironmentId={hostEnvironmentId}
          number={index + 1}
          onRemove={onRemove}
        />
      ))}
    </div>
  ) : null
}
