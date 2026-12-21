import { createAppIconImage } from './app-icon'
import { getAppliedAppIconValue } from './applied-app-icon-value'

// macOS notifications use the bundle icon and ignore this option.
export function getWindowsNotificationIcon(): Electron.NativeImage | undefined {
  if (process.platform !== 'win32') {
    return undefined
  }
  const image = createAppIconImage(getAppliedAppIconValue())
  return image.isEmpty() ? undefined : image
}
