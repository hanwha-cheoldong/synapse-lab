import type { Page } from '@stablyai/playwright-test'

export const PAIRED_DIAG_ENV = { ORCA_STARTUP_DIAGNOSTICS: '1', ELECTRON_ENABLE_LOGGING: '1' }

export async function waitForSessionReadyWithDiagnostics(page: Page, name: string): Promise<void> {
  page.on('console', (m) => console.log(`[diag:console:${m.type()}] ${m.text().slice(0, 600)}`))
  page.on('pageerror', (e) => console.log(`[diag:pageerror] ${e.stack ?? e.message}`))
  try {
    await page.waitForFunction(
      () => window.__store?.getState().workspaceSessionReady === true,
      null,
      { timeout: 30_000 }
    )
  } catch (error) {
    const probe = await Promise.race([
      page
        .evaluate(() => {
          const s = window.__store!.getState() as unknown as Record<string, unknown>
          return JSON.stringify({
            hydrationSucceeded: s.hydrationSucceeded,
            terminalStartupRestorationReady: s.terminalStartupRestorationReady,
            pendingReconnectWorktreeIds: s.pendingReconnectWorktreeIds,
            activeView: s.activeView,
            activeWorktreeId: s.activeWorktreeId,
            reposCount: Array.isArray(s.repos) ? s.repos.length : null,
            settingsLoaded: s.settings != null,
            testIds: Array.from(document.querySelectorAll('[data-testid]'))
              .slice(0, 8)
              .map((el) => el.getAttribute('data-testid'))
          })
        })
        .catch((e: unknown) => `evaluate-failed: ${String(e)}`),
      new Promise<string>((resolve) =>
        setTimeout(() => resolve('renderer-unresponsive (5s)'), 5_000)
      )
    ])
    console.log(`[diag:session-not-ready] ${name} ${probe}`)
    const ipc = await page
      .evaluate(async () => {
        const within = <T>(p: Promise<T> | undefined, label: string) =>
          Promise.race([
            Promise.resolve(p).then(
              (v) => `${label}=${JSON.stringify(v)?.slice(0, 200)}`,
              (e: unknown) => `${label}=rejected:${String(e)}`
            ),
            new Promise<string>((r) => setTimeout(() => r(`${label}=pending>3s`), 3_000))
          ])
        const api = window.api as unknown as Record<string, Record<string, () => Promise<unknown>>>
        const settings = api.settings?.get?.() as Promise<Record<string, unknown>> | undefined
        return Promise.all([
          within(api.auth?.getSession?.(), 'auth.getSession'),
          within(
            settings?.then((v) => ({ uiLanguage: v?.uiLanguage, theme: v?.theme })),
            'settings.get'
          )
        ])
      })
      .catch((e: unknown) => [`ipc-evaluate-failed: ${String(e)}`])
    console.log(`[diag:gate-ipc] ${name} ${ipc.join(' | ')}`)
    throw error
  }
}
