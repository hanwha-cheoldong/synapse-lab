import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { forwardRef, useMemo } from 'react'
import { NativeChatComposerPane } from './NativeChatComposerPane'
import { ChatSecretKeepContext } from '../chat-secrets/chat-secret-keep-context'
import type {
  NativeChatComposerHandle,
  NativeChatComposerProps
} from './native-chat-composer-types'

export const NativeChatComposer = forwardRef<NativeChatComposerHandle, NativeChatComposerProps>(
  function NativeChatComposer(props, ref): React.JSX.Element {
    // A new chat's host has no record to keep keys under until it opens.
    const sessionId = props.structuredTransport?.sessionPending
      ? undefined
      : props.structuredTransport?.sessionId
    const environmentId = props.structuredTransport?.runtimeEnvironmentId ?? null
    const chatSecretScope = useMemo(
      () => (sessionId === undefined ? null : { sessionId, environmentId }),
      [sessionId, environmentId]
    )
    return (
      <ChatSecretKeepContext.Provider value={chatSecretScope}>
        <NativeChatTextAttachmentScope enabled draftScopeKey={props.draftScopeKey ?? props.paneKey}>
          <NativeChatComposerPane {...props} ref={ref} />
        </NativeChatTextAttachmentScope>
      </ChatSecretKeepContext.Provider>
    )
  }
)
