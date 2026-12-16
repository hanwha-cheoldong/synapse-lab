import { useSyncExternalStore } from 'react'

export type MarkdownTranslateRunState = {
  requestId: string
  done: number
  total: number
  canceling: boolean
}

const runs = new Map<string, MarkdownTranslateRunState>()
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startMarkdownTranslateRun(fileKey: string, requestId: string): void {
  runs.set(fileKey, { requestId, done: 0, total: 0, canceling: false })
  emit()
}

export function updateMarkdownTranslateRun(
  fileKey: string,
  patch: Partial<Omit<MarkdownTranslateRunState, 'requestId'>>
): void {
  const current = runs.get(fileKey)
  if (current) {
    runs.set(fileKey, { ...current, ...patch })
    emit()
  }
}

export function finishMarkdownTranslateRun(fileKey: string): void {
  if (runs.delete(fileKey)) {
    emit()
  }
}

export function getMarkdownTranslateRun(fileKey: string): MarkdownTranslateRunState | undefined {
  return runs.get(fileKey)
}

export function useMarkdownTranslateRun(fileKey: string): MarkdownTranslateRunState | undefined {
  return useSyncExternalStore(subscribe, () => runs.get(fileKey))
}
