import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { forwardRef, useMemo } from 'react'
import { NativeChatComposerPane } from './NativeChatComposerPane'
import { ChatSecretKeepContext } from '../chat-secrets/chat-secret-keep-context'
import { useNativeChatComposerStructuredTransport } from './submit/native-chat-structured-composer-transport'
import type { NativeChatComposerProps } from './native-chat-composer-types'
import type { NativeChatComposerHandle } from '@/store/native-chat/mounted-composers/native-chat-composer-handle'

export const NativeChatComposer = forwardRef<NativeChatComposerHandle, NativeChatComposerProps>(
  function NativeChatComposer(props, ref): React.JSX.Element {
    const structuredTransport = useNativeChatComposerStructuredTransport(
      props.structuredTransport,
      !props.editSession && !props.launchPrompt && !props.workspacePending
    )
    const sessionId = structuredTransport?.sessionId
    const environmentId = structuredTransport?.runtimeEnvironmentId ?? null
    // A starting chat, a launch's first prompt and a workspace being created have no chat yet.
    const unopened =
      structuredTransport !== undefined &&
      (structuredTransport.sessionPending === true ||
        structuredTransport.pendingCreationId !== undefined ||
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
          <NativeChatComposerPane {...props} structuredTransport={structuredTransport} ref={ref} />
        </NativeChatTextAttachmentScope>
      </ChatSecretKeepContext.Provider>
    )
  }
)
