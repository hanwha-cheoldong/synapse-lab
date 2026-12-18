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
            reposCount: Array.isArray(s.repos) ? s.repos.length : null
          })
        })
        .catch((e: unknown) => `evaluate-failed: ${String(e)}`),
      new Promise<string>((resolve) =>
        setTimeout(() => resolve('renderer-unresponsive (5s)'), 5_000)
      )
    ])
    console.log(`[diag:session-not-ready] ${name} ${probe}`)
    throw error
  }
}
