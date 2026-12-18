import { useAppStore } from '@/store'
import { i18n, loadRendererUiLanguage } from '@/i18n/i18n'
import { defineFixture, type ComponentFixture } from '../../../component-fixtures/component-fixture'
import type { MultiAnswer, MultiAnswerGroup } from '../../../../../shared/bots/bot-multi-answer'
import { BotMultiAnswerGroupView } from './BotMultiAnswerGroupView'
import { BotMultiAnswerInput } from './BotMultiAnswerInput'

const base = Date.now() - 42_000
const answer = (agent: string, patch: Partial<MultiAnswer>): MultiAnswer => ({
  agent,
  sessionId: `s-${agent}`,
  status: 'done',
  text: '',
  startedAt: base,
  endedAt: base + 12_000,
  blocked: 0,
  ...patch
})
const group = (
  answers: MultiAnswer[],
  extra: Partial<MultiAnswerGroup> = {}
): MultiAnswerGroup => ({
  id: 'g',
  botId: 'b',
  chatSessionId: 'c',
  question: 'Summarize this folder README and create the missing docs file',
  createdAt: base,
  answers,
  ...extra
})
const noop = (): void => {}
const view = (g: MultiAnswerGroup): React.JSX.Element => (
  <div className="p-3">
    <BotMultiAnswerGroupView group={g} onStop={noop} onRetry={noop} onPick={noop} onCancel={noop} />
  </div>
)

type Lang = 'ko' | 'en'
const TEXT: Record<Lang, { question: string; claude: string; codex: string }> = {
  ko: {
    question: '이 폴더의 README를 요약하고, 없는 설명 파일을 만들어 줘',
    claude:
      '이 폴더에는 README 한 개와 설정 파일 두 개가 있습니다.\n\n- README: 프로젝트 소개와 실행 방법\n- 설정: 빌드 옵션\n\n설명 파일은 읽기 전용 단계라 만들지 않고, 계속하면 만들 수 있습니다.',
    codex: '요약: 소개, 실행 방법, 빌드 옵션 순서로 정리되어 있습니다.'
  },
  en: {
    question: 'Summarize this folder README and create the missing docs file',
    claude:
      'This folder has one README and two config files.\n\n- README: project intro and how to run it\n- Config: build options\n\nThe docs file is not created in this read-only step; it can be created once you continue.',
    codex: 'Summary: it covers the intro, how to run it, then the build options.'
  }
}

function scene(
  lang: Lang,
  render: (text: (typeof TEXT)[Lang]) => React.JSX.Element,
  interact?: ComponentFixture['interact']
): ComponentFixture {
  return defineFixture({
    width: 1000,
    setup: () => {
      useAppStore.setState((state) => ({
        settings: state.settings && { ...state.settings, uiLanguage: lang }
      }))
    },
    render: () => render(TEXT[lang]),
    interact: async (frame) => {
      await i18n.changeLanguage(await loadRendererUiLanguage(lang))
      await new Promise((resolve) => setTimeout(resolve, 150))
      await interact?.(frame)
    }
  })
}

const withQuestion = (g: MultiAnswerGroup, text: { question: string }): MultiAnswerGroup => ({
  ...g,
  question: text.question
})

const agents = (unavailable: boolean) => [
  { agent: 'claude', selectable: true },
  { agent: 'codex', selectable: true },
  {
    agent: 'gemini',
    selectable: !unavailable,
    reason: unavailable ? ('unavailable' as const) : undefined
  }
]
const input = (unavailable: boolean): React.JSX.Element => (
  <div className="pt-3">
    <BotMultiAnswerInput
      agents={agents(unavailable)}
      initialSelection={['claude', 'codex']}
      waitingForPick={false}
      busy={false}
      onSend={noop}
      onClose={noop}
    />
  </div>
)
const typeQuestion = async (frame: HTMLElement, lang: Lang): Promise<void> => {
  const box = frame.querySelector<HTMLTextAreaElement>('textarea')
  if (box) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    setter?.call(box, TEXT[lang].question)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function langScenes(lang: Lang) {
  return {
    start: scene(
      lang,
      () => input(false),
      async (frame) => {
        await typeQuestion(frame, lang)
      }
    ),
    unavailable: scene(
      lang,
      () => input(true),
      async (frame) => {
        await typeQuestion(frame, lang)
        const chip = frame.querySelector<HTMLElement>('[data-multi-answer-chip=gemini]')
        chip?.dispatchEvent(
          new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' })
        )
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    ),
    running: scene(lang, (text) =>
      view(
        withQuestion(
          group([
            answer('claude', {
              status: 'running',
              text: text.claude.slice(0, 80),
              endedAt: undefined,
              model: 'Opus 5.5'
            }),
            answer('codex', { status: 'running', text: '', endedAt: undefined, model: 'GPT-5.5' })
          ]),
          text
        )
      )
    ),
    compared: scene(lang, (text) =>
      view(
        withQuestion(
          group([
            answer('claude', { text: text.claude, model: 'Opus 5.5', blocked: 1 }),
            answer('codex', { text: text.codex, model: 'GPT-5.5', endedAt: base + 9000 })
          ]),
          text
        )
      )
    ),
    failed: scene(
      lang,
      (text) =>
        view(
          withQuestion(
            group([
              answer('claude', {
                status: 'failed',
                text: 'Credit balance is too low',
                error: 'Credit balance is too low',
                endedAt: base + 2000,
                model: 'Opus 5.5'
              }),
              answer('codex', {
                status: 'failed',
                text: '',
                error: 'Not logged in · Please run /login',
                endedAt: base + 3000,
                model: 'GPT-5.5'
              })
            ]),
            text
          )
        ),
      async (frame) => {
        frame.querySelectorAll<HTMLDetailsElement>('details').forEach((el) => (el.open = true))
      }
    ),
    folded: scene(
      lang,
      (text) =>
        view(
          withQuestion(
            group(
              [
                answer('claude', { text: text.claude, model: 'Opus 5.5' }),
                answer('codex', { text: text.codex, model: 'GPT-5.5' })
              ],
              {
                picked: { agent: 'claude', continuedSessionId: 's-claude', pickedAt: base + 20_000 }
              }
            ),
            text
          )
        ),
      async (frame) => {
        frame.querySelector<HTMLElement>('[data-multi-answer-folded] > button')?.click()
        await new Promise((resolve) => setTimeout(resolve, 100))
        frame
          .querySelectorAll<HTMLElement>('[data-multi-answer-folded] [aria-expanded=false]')
          .forEach((el) => el.click())
      }
    )
  }
}
const ko = langScenes('ko')
const en = langScenes('en')
export const koStart = ko.start
export const koUnavailable = ko.unavailable
export const koRunning = ko.running
export const koCompared = ko.compared
export const koFailed = ko.failed
export const koFolded = ko.folded
export const enStart = en.start
export const enUnavailable = en.unavailable
export const enRunning = en.running
export const enCompared = en.compared
export const enFailed = en.failed
export const enFolded = en.folded
