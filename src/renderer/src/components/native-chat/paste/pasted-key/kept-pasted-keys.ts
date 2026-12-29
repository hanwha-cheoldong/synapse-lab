/** Pasted keys the person chose to keep safely, held in this window until the message is sent. */
import { useSyncExternalStore } from 'react'
import { pastedKeyValue, pendingPastedKeys } from './pasted-key-tokens'

export type KeptPastedKey = { name: string; replace: boolean }

const kept = new Map<string, KeptPastedKey>()
let version = 0
const listeners = new Set<() => void>()

export function keptPastedKey(id: string): KeptPastedKey | null {
  return kept.get(id) ?? null
}

export function keepPastedKey(id: string, choice: KeptPastedKey | null): void {
  if (choice) {
    kept.set(id, choice)
  } else {
    kept.delete(id)
  }
  version += 1
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** For render: the compiled component reuses a plain `keptPastedKey` read. */
export function useKeptPastedKey(id: string): KeptPastedKey | null {
  return useSyncExternalStore(subscribe, () => keptPastedKey(id))
}

/** Changes with every choice; key render-time reads of them on it. */
export function useKeptPastedKeyChoices(): number {
  return useSyncExternalStore(subscribe, () => version)
}

/** A starting name from the recognized kind, e.g. "OpenAI" → OPENAI_API_KEY. */
export function defaultKeptKeyName(label: string): string {
  const kind = label
    .replace(/ \S+…$/, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
  return kind === 'GITHUB' || kind === 'GITLAB' ? `${kind}_TOKEN` : `${kind}_API_KEY`
}

export type KeptKeysInText = {
  secrets: { name: string; value: string }[]
  replace: boolean
  /** Names that must still be free. */
  unreplaced: string[]
  /** Two keys in one message can't share a name. */
  duplicateName: boolean
  /** `text` with each kept key's token swapped for its name. */
  text: string
}

export function keptKeysIn(text: string): KeptKeysInText | null {
  const found = pendingPastedKeys(text).flatMap((key) => {
    const choice = kept.get(key.id)
    const value = pastedKeyValue(key.id)
    return choice && value !== null ? [{ token: key.token, value, ...choice }] : []
  })
  if (found.length === 0) {
    return null
  }
  return {
    secrets: found.map(({ name, value }) => ({ name, value })),
    replace: found.some((key) => key.replace),
    unreplaced: found.filter((key) => !key.replace).map((key) => key.name),
    duplicateName: new Set(found.map((key) => key.name)).size !== found.length,
    text: found.reduce((next, key) => next.replace(key.token, key.name), text)
  }
}
