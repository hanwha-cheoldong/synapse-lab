import { ConfirmationDialogProvider } from '@/components/dismiss/confirmation/confirmation-dialog'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatPastedKeyChoices } from '../paste/pasted-key/NativeChatPastedKeyChoices'
import { keepPastedKey } from '../paste/pasted-key/kept-pasted-keys'
import { maskPastedKeys, pendingPastedKeys } from '../paste/pasted-key/pasted-key-tokens'
import { ChatSecretKeepContext } from './chat-secret-keep-context'
import { NativeChatChatSecretsDock } from './NativeChatChatSecretsDock'

// Built from a repeated letter, so it is plainly not anyone's key.
const draft = `Call the API with ${maskPastedKeys(`sk-proj-${'x'.repeat(40)}`)}`
const scope = { sessionId: 'fixture-chat', environmentId: null }
const HOUR = 60 * 60_000

type Host = {
  support?: object
  held?: string[]
  requests?: { waiting: boolean }[]
}

function host({ support, held = [], requests = [] }: Host) {
  return (language: 'en' | 'ko') => (): void => {
    localStorage.setItem('synapseLab.chatSecretsPreview', '1')
    useAppStore.setState((state) => ({
      settings: state.settings && { ...state.settings, uiLanguage: language }
    }))
    window.api.runtime.call = async ({ method }) => ({
      id: method,
      ok: true,
      result:
        method === 'chatSecrets.support'
          ? (support ?? { ok: true, weakerProtection: false })
          : {
              secrets: held.map((name, index) => ({
                name,
                expiresAt: Date.now() + (23 - index * 9) * HOUR,
                allowed: false
              }))
            },
      _meta: { runtimeId: 'fixture' }
    })
    window.api.runtime.subscribe = async ({ method }, onResponse) => {
      onResponse({
        id: method,
        ok: true,
        result: {
          type: 'requests',
          requests: requests.map(({ waiting }, index) => ({
            requestId: `request-${index}`,
            names: ['OPENAI_API_KEY'],
            commands: [
              'sh -c printf "Authorization: Bearer %s" "$OPENAI_API_KEY" | curl -H @- https://api.example.com/v1/models',
              'python3 scripts/upload_report.py'
            ],
            moreCommands: 0,
            createdAt: Date.now(),
            allowedUntil: Date.now() + 20 * HOUR,
            waiting
          }))
        },
        _meta: { runtimeId: 'fixture' }
      })
      return { unsubscribe: () => {}, sendBinary: () => {} }
    }
  }
}

const choices = () => (
  <ConfirmationDialogProvider>
    <ChatSecretKeepContext.Provider value={scope}>
      <NativeChatPastedKeyChoices text={draft} getField={() => null} />
    </ChatSecretKeepContext.Provider>
  </ConfirmationDialogProvider>
)

const keep = (): void =>
  keepPastedKey(pendingPastedKeys(draft)[0].id, { name: 'OPENAI_API_KEY', replace: false })
const forget = (): void => keepPastedKey(pendingPastedKeys(draft)[0].id, null)

function choosing(language: 'en' | 'ko', given: Host, kept: boolean) {
  return defineFixture({
    width: 640,
    setup: () => {
      host(given)(language)()
      ;(kept ? keep : forget)()
    },
    render: choices
  })
}

const dockHost: Host = {
  held: ['OPENAI_API_KEY', 'GITHUB_TOKEN'],
  requests: [{ waiting: true }, { waiting: false }]
}

function dock(language: 'en' | 'ko') {
  return defineFixture({
    width: 640,
    setup: host(dockHost)(language),
    render: () => (
      <NativeChatChatSecretsDock sessionId={scope.sessionId} target={{ kind: 'local' }} />
    ),
    interact: async (frame) => {
      // The list opens from its own button, the only one that says how many keys are kept.
      for (let attempt = 0; attempt < 50; attempt += 1) {
        const toggle = frame.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
        if (toggle) {
          toggle.click()
          return
        }
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
    }
  })
}

const weaker: Host = { support: { ok: true, weakerProtection: true } }
const taken: Host = { held: ['OPENAI_API_KEY'] }
const unsupported: Host = { support: { ok: false, code: 'unsupported_agent', message: '' } }

export const offeredEn = choosing('en', {}, false)
export const offeredKo = choosing('ko', {}, false)
export const namingEn = choosing('en', weaker, true)
export const namingKo = choosing('ko', weaker, true)
export const nameTakenEn = choosing('en', taken, true)
export const nameTakenKo = choosing('ko', taken, true)
export const unsupportedEn = choosing('en', unsupported, false)
export const unsupportedKo = choosing('ko', unsupported, false)
export const dockEn = dock('en')
export const dockKo = dock('ko')
