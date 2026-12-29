import { queuedMessageWithEdit } from '../../../../../../shared/native-chat/input/queued-messages/queued-message-edit'
import { storeQueuedEditKeptKeys } from '../../paste/pasted-key/store-outgoing-kept-keys'
import {
  nativeChatQueuedEditHeld,
  nativeChatQueuedEditInput
} from './native-chat-queued-edit-draft'
import type {
  NativeChatQueuedEditSession,
  StructuredQueuedEditArgs
} from './native-chat-queued-edit-session'

/** What Save writes, or null when it cannot. A promise only when kept keys are stored first. */
export function prepareNativeChatQueuedEditSave(
  edit: NativeChatQueuedEditSession,
  transport: StructuredQueuedEditArgs['transport'],
  isOpen: () => boolean
) {
  const imagesCapable = transport.imagesCapable === true
  const read = () =>
    nativeChatQueuedEditInput(edit, imagesCapable, transport.skillsCapable === true)
  const savable = (input: ReturnType<typeof read>) => {
    const edited = queuedMessageWithEdit(edit.body, input)
    return edited.ok && !nativeChatQueuedEditHeld(edit, imagesCapable) ? { input, edited } : null
  }
  const ready = savable(read())
  // Keys are stored only for an edit that can be saved.
  const keeping = ready && storeQueuedEditKeptKeys(ready.input.text, transport.target, edit)
  if (!keeping) {
    return ready
  }
  return keeping.then((named) => {
    if (!named || !isOpen()) {
      return null
    }
    // Typed on while storing: save what the box reads now.
    const input = read()
    const text = named(input.text)
    return text === null ? null : savable({ ...input, text })
  })
}
