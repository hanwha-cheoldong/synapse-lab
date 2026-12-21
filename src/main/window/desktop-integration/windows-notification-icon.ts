let appliedAppIconImage: Electron.NativeImage | undefined

export function setAppliedAppIconImage(image: Electron.NativeImage): void {
  appliedAppIconImage = image
}

// macOS notifications use the bundle icon and ignore this option.
export function getWindowsNotificationIcon(): Electron.NativeImage | undefined {
  return process.platform === 'win32' ? appliedAppIconImage : undefined
}
