/** The one pending purge: at the next expiry, or a retry. */
export class ChatSecretPurgeTimer {
  private timer: ReturnType<typeof setTimeout> | null = null
  private stopped = false

  constructor(private readonly purge: () => void) {}

  set(delayMs: number | null): void {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    if (delayMs !== null && !this.stopped) {
      this.timer = setTimeout(this.purge, delayMs)
      this.timer.unref?.()
    }
  }

  stop(): void {
    this.set(null)
    this.stopped = true
  }
}
