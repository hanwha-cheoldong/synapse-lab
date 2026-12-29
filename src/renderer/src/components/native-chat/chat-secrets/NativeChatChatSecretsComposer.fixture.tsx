import { Toaster } from 'sonner'
import { ConfirmationDialogProvider } from '@/components/dismiss/confirmation/confirmation-dialog'
import { useState } from 'react'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { CHAT_SECRETS_RUNTIME_CAPABILITY } from '../../../../../shared/chat-secrets/chat-secret-capability'
import {
  MIN_COMPATIBLE_RUNTIME_CLIENT_VERSION,
  RUNTIME_PROTOCOL_VERSION
} from '../../../../../shared/remote-runtime/protocol/protocol-version'
import { nativeChatAppearanceStyle } from '../appearance/native-chat-appearance-style'
import { NativeChatComposer } from '../composer/NativeChatComposer'
import type { NativeChatStructuredComposerTransport } from '../composer/submit/native-chat-structured-composer-transport'
import { updateNativeChatComposerDraft } from '../drafts/native-chat-composer-draft-store'
import { NativeChatEmptyState } from '../host-access/NativeChatEmptyState'
import { keepPastedKey } from '../paste/pasted-key/kept-pasted-keys'
import { maskPastedKeys, pendingPastedKeys } from '../paste/pasted-key/pasted-key-tokens'
import { NativeChatQueuedMessageComposer } from '../queue/editing/NativeChatQueuedMessageComposer'

// Built from a repeated letter, so it is plainly not anyone's key.
const draft = `Call the API with ${maskPastedKeys(`sk-proj-${'x'.repeat(40)}`)}`
const SCOPE = 'chat-secret-composer-fixture'

type Given = { support?: object; store?: object; environmentId?: string; kept?: boolean }

function setup(language: 'en' | 'ko', { support, store, environmentId, kept }: Given) {
  return (): void => {
    localStorage.setItem('synapseLab.chatSecretsPreview', '1')
    useAppStore.setState((state) => ({
      settings: state.settings && { ...state.settings, uiLanguage: language }
    }))
    const answer = (method: string) => ({
      id: method,
      ok: true as const,
      result:
        method === 'chatSecrets.support'
          ? (support ?? { ok: true, weakerProtection: environmentId !== undefined })
          : method === 'chatSecrets.store'
            ? store
            : method === 'status.get'
              ? {
                  runtimeId: 'fixture',
                  runtimeProtocolVersion: RUNTIME_PROTOCOL_VERSION,
                  minCompatibleRuntimeClientVersion: MIN_COMPATIBLE_RUNTIME_CLIENT_VERSION,
                  capabilities: [CHAT_SECRETS_RUNTIME_CAPABILITY]
                }
              : { secrets: [] },
      _meta: { runtimeId: 'fixture' }
    })
    window.api.runtime.call = async ({ method }) => answer(method)
    window.api.runtimeEnvironments.call = async ({ method }) => answer(method)
    updateNativeChatComposerDraft(SCOPE, { text: draft, images: [] }, 'immediate')
    const [{ id }] = pendingPastedKeys(draft)
    keepPastedKey(id, kept ? { name: 'OPENAI_API_KEY', replace: false } : null)
  }
}

const transport = (environmentId: string | null): NativeChatStructuredComposerTransport => ({
  capturePresentation: () => () => true,
  send: () => true,
  dispatchCommand: async () => ({ handled: false, accepted: false, error: null }),
  optionsSurface: {
    getSnapshot: () => [],
    setOption: async () => ({ snapshot: [] }),
    invokeAction: async () => ({ snapshot: [] }),
    subscribe: () => () => {}
  },
  optionSnapshot: [],
  onError: () => {},
  runtime: environmentId === null ? 'local' : 'remote',
  sessionId: 'fixture-chat',
  runtimeEnvironmentId: environmentId
})

function Chat({
  environmentId,
  queued,
  opening
}: {
  environmentId: string | null
  queued?: boolean
  opening?: boolean
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const chat = {
    ...transport(environmentId),
    onError: setError,
    ...(opening ? { sessionPending: true } : {})
  }
  return (
    <ConfirmationDialogProvider>
      <div
        data-native-chat-root="true"
        className="native-chat-appearance flex flex-col justify-end bg-chat-pane"
        style={{ ...nativeChatAppearanceStyle({}), minHeight: 480 }}
      >
        {queued ? (
          <NativeChatQueuedMessageComposer
            editor={{
              messageId: 'queued-message',
              draftScopeKey: SCOPE,
              text: draft,
              change: () => {},
              acquiring: false,
              saving: false,
              canSave: true,
              imagesCapable: false,
              save: () => {},
              cancel: () => {}
            }}
            attachTo={{ terminalTabId: SCOPE, agent: 'claude', transport: chat }}
          />
        ) : (
          <>
            <div className="flex flex-1 flex-col">
              <NativeChatEmptyState kind="empty" agent="claude" />
            </div>
            <NativeChatComposer
              terminalTabId={SCOPE}
              paneKey={SCOPE}
              draftScopeKey={SCOPE}
              targetPtyId={null}
              agent="claude"
              structuredTransport={chat}
              notices={error ? [{ key: 'send', kind: 'error', text: error }] : []}
            />
          </>
        )}
      </div>
      <Toaster />
    </ConfirmationDialogProvider>
  )
}

const press = async (frame: HTMLElement): Promise<void> => {
  // The choices appear once the host has answered what it supports.
  for (let attempt = 0; attempt < 120; attempt += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  frame
    .querySelector<HTMLButtonElement>('button[aria-label="Send"], button[aria-label="보내기"]')
    ?.click()
}

function chat(
  language: 'en' | 'ko',
  given: Given,
  extra: { queued?: true; send?: true; opening?: true } = {}
) {
  return defineFixture({
    width: 640,
    setup: setup(language, given),
    render: () => (
      <Chat
        environmentId={given.environmentId ?? null}
        queued={extra.queued}
        opening={extra.opening}
      />
    ),
    ...(extra.send ? { interact: press } : {})
  })
}

const failing: Given = {
  kept: true,
  store: { ok: false, code: 'storage_failed', message: '' }
}
const lostStorage: Given = {
  kept: true,
  store: { ok: false, code: 'secure_storage_unavailable', message: '' }
}
const unsupported = (code: string): Given => ({ support: { ok: false, code, message: '' } })
const noStorage = unsupported('secure_storage_unavailable')
const ssh = unsupported('unsupported_ssh')
const wsl = unsupported('unsupported_wsl')
const server: Given = { environmentId: 'fixture-server', kept: true }

export const newChatOfferedEn = chat('en', {})
export const newChatOfferedKo = chat('ko', {})
export const newChatNamingEn = chat('en', { kept: true })
export const newChatNamingKo = chat('ko', { kept: true })
export const storeFailedEn = chat('en', failing, { send: true })
export const storeFailedKo = chat('ko', failing, { send: true })
export const noSecureStorageEn = chat('en', noStorage)
export const noSecureStorageKo = chat('ko', noStorage)
export const sshEn = chat('en', ssh)
export const sshKo = chat('ko', ssh)
export const wslEn = chat('en', wsl)
export const wslKo = chat('ko', wsl)
export const queuedEditEn = chat('en', { kept: true }, { queued: true })
export const queuedEditKo = chat('ko', { kept: true }, { queued: true })
export const serverEn = chat('en', server)
export const serverKo = chat('ko', server)
export const openingEn = chat('en', {}, { opening: true })
export const openingKo = chat('ko', {}, { opening: true })
export const storageLostEn = chat('en', lostStorage, { send: true })
export const storageLostKo = chat('ko', lostStorage, { send: true })
