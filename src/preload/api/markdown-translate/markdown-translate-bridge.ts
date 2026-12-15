import { ipcRenderer } from 'electron'
import {
  MARKDOWN_TRANSLATE_CHANNELS,
  type MarkdownTranslateProgress
} from '../../../shared/markdown-translate/markdown-translate-types'
import type { MarkdownTranslateApi } from './markdown-translate-api'

export const markdownTranslateApi: MarkdownTranslateApi = {
  run: (request) => ipcRenderer.invoke(MARKDOWN_TRANSLATE_CHANNELS.run, request),
  cancel: (requestId) => ipcRenderer.invoke(MARKDOWN_TRANSLATE_CHANNELS.cancel, requestId),
  onProgress: (listener) => {
    const wrapped = (_event: unknown, progress: MarkdownTranslateProgress): void =>
      listener(progress)
    ipcRenderer.on(MARKDOWN_TRANSLATE_CHANNELS.progress, wrapped)
    return () => ipcRenderer.removeListener(MARKDOWN_TRANSLATE_CHANNELS.progress, wrapped)
  }
}
