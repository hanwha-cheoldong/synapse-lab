import { expect, it } from 'vitest'
import { detectPastedKeys } from './pasted-key-detect'

// Fakes are assembled at run time, so no key-shaped literal sits in the repository.
const run = (length: number): string => 'Ab3'.repeat(Math.ceil(length / 3)).slice(0, length)
const fake = (prefix: string, length: number): string => prefix + run(length)

const FAKES: readonly [string, string][] = [
  ['Anthropic', fake(['sk', 'ant', 'api03-'].join('-'), 80)],
  ['OpenRouter', fake(['sk', 'or', 'v1-'].join('-'), 64)],
  ['OpenAI', fake(['sk', 'proj-'].join('-'), 48)],
  ['OpenAI', fake(['sk', '-'].join(''), 48)],
  ['GitHub', fake(['ghp', '_'].join(''), 36)],
  ['GitHub', fake(['github', '_pat_'].join(''), 60)],
  ['Google', fake(['AI', 'za'].join(''), 35)],
  ['Slack', `${'xox'}b-1234567890-${run(20)}`],
  ['npm', fake(['npm', '_'].join(''), 36)],
  ['Linear', fake(['lin', '_api_'].join(''), 40)],
  ['Stripe', fake(['sk', 'live_'].join('_'), 24)],
  ['Stripe', fake(['rk', 'live_'].join('_'), 24)],
  ['GitLab', fake(['glp', 'at-'].join(''), 20)],
  ['Hugging Face', fake(['hf', '_'].join(''), 34)],
  ['xAI', fake(['xai', '-'].join(''), 80)],
  ['Groq', fake(['gsk', '_'].join(''), 52)],
  ['Tavily', fake(['tvly', '-'].join(''), 32)],
  ['SendGrid', `${'SG'}.${run(22)}.${run(43)}`]
]

it.each(FAKES)('recognizes a %s key alone and as NAME=value', (name, key) => {
  for (const text of [key, `API_KEY=${key}`, `export TOKEN="${key}"`, `키는 ${key} 입니다`]) {
    const [match, ...rest] = detectPastedKeys(text)
    expect(rest).toEqual([])
    expect(match.name).toBe(name)
    expect(text.slice(match.start, match.end)).toBe(key)
    expect(match.preview.length).toBeLessThan(key.length / 2)
  }
})

it('takes each key of a mixed paste and each private key block, leaving the text', () => {
  const block = `-----BEGIN RSA ${'PRIVATE'} KEY-----\n${run(64)}\n-----END RSA ${'PRIVATE'} KEY-----`
  const text = `설정\nA=${FAKES[3][1]}\n메모\nB=${FAKES[4][1]}\n${block}\n끝`
  expect(detectPastedKeys(text).map(({ start, end }) => text.slice(start, end))).toEqual([
    FAKES[3][1],
    FAKES[4][1],
    block
  ])
})

it.each([
  ['a commit hash', '904426b5d13c0a1e9f7b2d4c6a8e0f1234567890'],
  ['a UUID', '43a5a1b4-2ba9-48a2-88d7-b62e4adc263b'],
  ['long code', `const data = "${run(400)}"`],
  ['a path', 'src/renderer/src/components/sk-spinner/task-list-item-checkbox-wrapper.tsx'],
  ['a class name', 'task-sk-abcdefghijklmnopqrstuvwxyz0123456789'],
  ['a publishable key', fake(['pk', 'live_'].join('_'), 24)],
  ['a public key block', `-----BEGIN PUBLIC KEY-----\n${run(64)}\n-----END PUBLIC KEY-----`],
  ...['VITE_', 'NEXT_PUBLIC_', 'EXPO_PUBLIC_', 'REACT_APP_'].map((prefix): [string, string] => [
    `a ${prefix} Google key`,
    `${prefix}FIREBASE_API_KEY="${FAKES[6][1]}"`
  ])
])('leaves %s alone', (_label, text) => {
  expect(detectPastedKeys(text)).toEqual([])
})

it('still flags a secret key under a public variable', () => {
  const text = `VITE_OPENAI_KEY=${FAKES[2][1]}\nNEXT_PUBLIC_GH=${FAKES[4][1]}`
  expect(detectPastedKeys(text).map((match) => match.name)).toEqual(['OpenAI', 'GitHub'])
})
