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
    const transport = props.structuredTransport
    const sessionId = transport?.sessionId
    const environmentId = transport?.runtimeEnvironmentId ?? null
    // A starting chat, a launch's first prompt and a workspace being created have no chat yet.
    const unopened =
      transport !== undefined &&
      (transport.sessionPending === true ||
        transport.pendingCreationId !== undefined ||
        props.launchPrompt !== undefined)
    const agent = props.agent
    const chatSecretScope = useMemo(
      () =>
        sessionId === undefined
          ? null
          : unopened
            ? { unopenedAgent: agent, environmentId }
            : { sessionId, environmentId },
      [sessionId, environmentId, unopened, agent]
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
