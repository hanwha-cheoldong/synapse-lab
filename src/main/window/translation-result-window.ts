import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  nativeTheme,
  type IpcMainInvokeEvent
} from 'electron'
import { join } from 'node:path'
import { desktopRendererHtmlPath } from './desktop-bundle-paths'
import { resolveMainBundleDir } from '../worker-threads/worker-thread-entry-path'
import {
  isBackgroundLaunch,
  showWindowWithoutStealingFocus
} from './activation/foreground-activation-policy'
import { installPrivilegedWindowNavigationPolicy } from './security/privileged-window-navigation'
import {
  RESULT_WINDOW_CHANNELS,
  type TranslationResultContent
} from '../../shared/markdown-translate/markdown-translate-types'

const WINDOW_PARTITION = 'synapse-lab-translation-result'

type ResultWindow = { window: BrowserWindow; content: TranslationResultContent }

const resultsByFile = new Map<string, ResultWindow>()
let handlersInstalled = false

function resultFor(event: IpcMainInvokeEvent): ResultWindow | null {
  for (const result of resultsByFile.values()) {
    if (
      !result.window.isDestroyed() &&
      result.window.webContents === event.sender &&
      event.senderFrame === event.sender.mainFrame
    ) {
      return result
    }
  }
  return null
}

function installHandlers(): void {
  if (handlersInstalled) {
    return
  }
  handlersInstalled = true
  ipcMain.handle(RESULT_WINDOW_CHANNELS.ready, (event) => resultFor(event)?.content ?? null)
  ipcMain.handle(RESULT_WINDOW_CHANNELS.copy, (event) => {
    const result = resultFor(event)
    if (!result) {
      return false
    }
    clipboard.writeText(result.content.markdown)
    return true
  })
  ipcMain.handle(RESULT_WINDOW_CHANNELS.close, (event) => resultFor(event)?.window.close())
}

function loadResultDocument(window: BrowserWindow): void {
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(`${process.env.ELECTRON_RENDERER_URL}/translation.html`)
  } else {
    void window.loadFile(desktopRendererHtmlPath('translation.html'))
  }
}

function bringForward(window: BrowserWindow): void {
  if (window.isMinimized()) {
    window.restore()
  }
  if (isBackgroundLaunch()) {
    showWindowWithoutStealingFocus(window)
    return
  }
  window.show()
  window.focus()
}

/** Opens the read-only result window for a file, or replaces the content of the one already open. */
export function showTranslationResult(fileKey: string, content: TranslationResultContent): void {
  installHandlers()
  const existing = resultsByFile.get(fileKey)
  if (existing && !existing.window.isDestroyed()) {
    existing.content = content
    existing.window.setTitle(content.title)
    existing.window.webContents.send(RESULT_WINDOW_CHANNELS.content, content)
    bringForward(existing.window)
    return
  }
  const window = new BrowserWindow({
    width: 860,
    height: 720,
    minWidth: 420,
    minHeight: 320,
    title: content.title,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0a' : '#ffffff',
    webPreferences: {
      preload: join(resolveMainBundleDir(__dirname), 'translation-result-preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: WINDOW_PARTITION,
      webviewTag: false
    }
  })
  installPrivilegedWindowNavigationPolicy(window.webContents)
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false)
  )
  window.webContents.session.setPermissionCheckHandler(() => false)
  window.on('page-title-updated', (event) => event.preventDefault())
  resultsByFile.set(fileKey, { window, content })
  window.once('ready-to-show', () => showWindowWithoutStealingFocus(window))
  window.on('closed', () => {
    if (resultsByFile.get(fileKey)?.window === window) {
      resultsByFile.delete(fileKey)
    }
  })
  loadResultDocument(window)
}
