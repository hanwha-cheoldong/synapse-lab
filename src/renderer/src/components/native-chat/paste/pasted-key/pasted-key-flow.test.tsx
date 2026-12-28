// @vitest-environment happy-dom
import { Editor } from '@tiptap/core'
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ConfirmationDialogContext } from '@/lib/confirmation/confirmation-dialog-context'
import { BotMultiAnswerInput } from '@/components/bots/multi-answer/BotMultiAnswerInput'
import { TooltipProvider } from '@/components/ui/tooltip'
import { insertNativeChatPastedText } from '../../composer/editor/native-chat-composer-input'
import { nativeChatPromptExtensions } from '../../composer/editor/native-chat-prompt-extensions'
import { createNativeChatPromptInput } from '../../composer/editor/native-chat-prompt-input-adapter'
import { createPromptTextPositionTracking } from '../../composer/editor/native-chat-prompt-text-position'
import { savedForm } from '../../../../store/native-chat/drafts/native-chat-composer-draft-saved-form'
import { updateNativeChatComposerDraft } from '../../../../store/native-chat/drafts/native-chat-composer-draft-store'
import { clearNativeChatComposerDraftsForTests } from '../../../../store/native-chat/drafts/native-chat-draft-reset'
import { NativeChatApprovalReplyFooter } from '../../prompts/NativeChatApprovalReplyFooter'
import { NativeChatQuestionAnswerField } from '../../prompts/NativeChatQuestionAnswerField'
import { admitNativeChatPastedText } from '../native-chat-composer-pasted-text-references'
import { useNativeChatPastedTextFile } from '../use-native-chat-pasted-text-file'
import { NativeChatPastedKeyChoices } from './NativeChatPastedKeyChoices'
import { maskedDroppedText } from './pasted-key-field'
import { holdAnswerForPastedKey, maskPastedKeys } from './pasted-key-tokens'

const KEY = ['ghp', 'Ab3'.repeat(12)].join('_')
const PASTE = `token=${KEY}\nplease use it`

beforeEach(() => {
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  // As in a browser, a range edit skips the instance setter React watches; happy-dom's does not.
  Object.defineProperty(HTMLTextAreaElement.prototype, 'setRangeText', {
    configurable: true,
    value(this: HTMLTextAreaElement, text: string, start: number, end: number) {
      setValue?.call(this, this.value.slice(0, start) + text + this.value.slice(end))
    }
  })
  // happy-dom has no execCommand; this is the insert the browser does.
  document.execCommand = (_command, _ui, value) => {
    const field = document.activeElement
    if (field instanceof HTMLTextAreaElement) {
      field.setRangeText(value ?? '', field.selectionStart, field.selectionEnd, 'end')
      fireEvent.input(field)
    }
    return true
  }
})

afterEach(() => {
  cleanup()
  clearNativeChatComposerDraftsForTests()
})

const paste = (field: HTMLTextAreaElement, text: string): void => {
  field.focus()
  fireEvent.paste(field, { clipboardData: { getData: () => text, types: ['text/plain'] } })
}

function textarea(element: Element): HTMLTextAreaElement {
  if (!(element instanceof HTMLTextAreaElement)) {
    throw new Error('expected a textarea')
  }
  return element
}

const confirmAlways = async (): Promise<boolean> => true

function editorInput(onTestFinished: (fn: () => void) => void) {
  const editor = new Editor({ extensions: nativeChatPromptExtensions() })
  onTestFinished(() => editor.destroy())
  const input = createNativeChatPromptInput({
    editor,
    scopeKey: undefined,
    adopted: { current: undefined },
    applyPosition: () => {},
    textPositions: createPromptTextPositionTracking()
  })
  return { editor, input }
}

function choices(input: ReturnType<typeof editorInput>['input'], confirmed: boolean) {
  const confirm = vi.fn(async () => confirmed)
  const view = render(
    <ConfirmationDialogContext.Provider value={confirm}>
      <NativeChatPastedKeyChoices text={input.value} getField={() => input} />
    </ConfirmationDialogContext.Provider>
  )
  return { confirm, view }
}

it('keeps the value out of the editor through remove, undo and redo', ({ onTestFinished }) => {
  const { editor, input } = editorInput(onTestFinished)
  insertNativeChatPastedText(input, PASTE)
  expect(input.value).toContain('please use it')
  const { view } = choices(input, false)
  expect(view.container.textContent).not.toContain(KEY)
  fireEvent.click(view.getByText('Remove'))
  expect(input.value).toBe('token=\nplease use it')
  for (const step of ['undo', 'undo', 'redo', 'redo'] as const) {
    editor.commands[step]()
    expect(JSON.stringify(editor.getJSON())).not.toContain(KEY)
  }
})

it('pastes as is only after the notice is confirmed', async ({ onTestFinished }) => {
  const { input } = editorInput(onTestFinished)
  insertNativeChatPastedText(input, PASTE)
  const refused = choices(input, false)
  await act(async () => fireEvent.click(refused.view.getByText('Paste as is')))
  expect(refused.confirm).toHaveBeenCalledOnce()
  expect(input.value).not.toContain(KEY)
  cleanup()
  const accepted = choices(input, true)
  await act(async () => fireEvent.click(accepted.view.getByText('Paste as is')))
  expect(input.value).toBe(PASTE)
})

it('holds send and saves no token or value in the draft', () => {
  const masked = maskPastedKeys(PASTE)
  expect(masked).not.toContain(KEY)
  updateNativeChatComposerDraft('agent-session:chat', { text: masked }, 'deferred')
  const notice = vi.fn()
  expect(admitNativeChatPastedText('agent-session:chat', masked, notice)).toBe(false)
  const saved = savedForm({
    text: masked,
    images: [],
    savedAt: 1,
    document: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: masked }] }]
    }
  })
  expect(JSON.stringify(saved)).not.toMatch(/⟦|ghp_/)
  expect(saved?.text).toBe('token=\nplease use it')
})

it('masks a long paste in place instead of saving it to a file, and refuses one over the limit', () => {
  const inserted: string[] = []
  const notice = vi.fn()
  const { result, rerender } = renderHook(
    (longPasteThreshold: number) =>
      useNativeChatPastedTextFile({
        scopeKey: 'agent-session:chat',
        scopeEditor: null,
        resolveAttachmentOwner: () => {
          throw new Error('a paste holding a key never reaches the host')
        },
        insertTypedText: (text) => inserted.push(text) > 0,
        setNotice: notice,
        longPasteThreshold
      }),
    { initialProps: Number.POSITIVE_INFINITY }
  )
  const long = `${'line\n'.repeat(8000)}${KEY}`
  result.current(long)
  expect(inserted[0]).not.toContain(KEY)
  rerender(100)
  result.current(long)
  expect(inserted).toHaveLength(1)
  expect(notice).toHaveBeenCalledOnce()
})

it('masks dropped text and leaves ordinary drops alone', () => {
  const data = (text: string): DataTransfer => {
    const transfer = new DataTransfer()
    transfer.setData('text/plain', text)
    return transfer
  }
  expect(maskedDroppedText(data(PASTE))).not.toContain(KEY)
  expect(maskedDroppedText(data('plain words'))).toBeNull()
})

it('masks a paste into the several-AIs box and holds Ask until a choice', () => {
  const onSend = vi.fn()
  const view = render(
    <ConfirmationDialogContext.Provider value={confirmAlways}>
      <TooltipProvider>
        <BotMultiAnswerInput
          agents={[
            { agent: 'claude', selectable: true },
            { agent: 'codex', selectable: true }
          ]}
          initialSelection={['claude', 'codex']}
          waitingForPick={false}
          busy={false}
          onSend={onSend}
          onClose={() => {}}
        />
      </TooltipProvider>
    </ConfirmationDialogContext.Provider>
  )
  const field = textarea(view.getByRole('textbox'))
  paste(field, PASTE)
  expect(field.value).not.toContain(KEY)
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(onSend).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(view.getByText('Remove'))
  fireEvent.click(view.getByText('Remove'))
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(onSend).toHaveBeenCalledWith('token=\nplease use it', ['claude', 'codex'])
})

it('masks a paste into the question answer and approval reply fields', () => {
  function Fields() {
    const [answer, setAnswer] = useState('')
    const [words, setWords] = useState('')
    return (
      <>
        <NativeChatQuestionAnswerField
          step={0}
          multiline
          singleLine={false}
          compact
          value={answer}
          chosen
          disabled={false}
          takesFocus={false}
          placeholder="answer"
          onChange={setAnswer}
          onPointerChoose={() => {}}
          onEnter={() => {}}
        />
        <NativeChatApprovalReplyFooter
          words={{
            optionId: 'deny',
            value: words,
            disabled: false,
            onChange: setWords,
            onSend: () => {},
            sendLabel: 'send',
            placeholder: 'reply'
          }}
          wrapOptions={false}
        >
          {null}
        </NativeChatApprovalReplyFooter>
      </>
    )
  }
  const view = render(
    <ConfirmationDialogContext.Provider value={confirmAlways}>
      <Fields />
    </ConfirmationDialogContext.Provider>
  )
  for (const placeholder of ['answer', 'reply']) {
    const field = textarea(view.getByPlaceholderText(placeholder))
    paste(field, PASTE)
    expect(field.value).toContain('please use it')
    expect(field.value).not.toContain(KEY)
  }
  expect(view.getAllByText('Paste as is')).toHaveLength(2)
})

it('shows the answer step still holding a key instead of submitting', () => {
  const show = vi.fn()
  expect(holdAnswerForPastedKey([{ other: 'ok' }, { other: maskPastedKeys(KEY) }], show)).toBe(true)
  expect(show).toHaveBeenCalledWith(1)
  expect(holdAnswerForPastedKey([{ other: 'ok' }], show)).toBe(false)
})
