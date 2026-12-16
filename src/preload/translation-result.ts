import type { IpcRenderer } from 'electron'
import {
  RESULT_WINDOW_CHANNELS,
  type TranslationResultContent
} from '../shared/markdown-translate/markdown-translate-types'

// Raw require keeps this sandboxed preload standalone in the CJS build.
const electron: {
  contextBridge: { exposeInMainWorld: (name: string, api: unknown) => void }
  ipcRenderer: Pick<IpcRenderer, 'invoke' | 'on' | 'removeListener'>
} = require('electron')
const { contextBridge, ipcRenderer } = electron

// Three fixed capabilities; no generic channel access reaches the page.
contextBridge.exposeInMainWorld('translationResult', {
  getContent: (): Promise<TranslationResultContent | null> =>
    ipcRenderer.invoke(RESULT_WINDOW_CHANNELS.ready),
  onContent: (listener: (content: TranslationResultContent) => void): (() => void) => {
    const wrapped = (_event: unknown, content: TranslationResultContent): void => listener(content)
    ipcRenderer.on(RESULT_WINDOW_CHANNELS.content, wrapped)
    return () => ipcRenderer.removeListener(RESULT_WINDOW_CHANNELS.content, wrapped)
  },
  copy: (): Promise<boolean> => ipcRenderer.invoke(RESULT_WINDOW_CHANNELS.copy),
  close: (): Promise<void> => ipcRenderer.invoke(RESULT_WINDOW_CHANNELS.close)
})
