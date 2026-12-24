// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as mobileUiGate from '../../../../shared/feature-gates/mobile-ui'
import { useAppStore } from '@/store/index'
import { sanitizeHydratedActiveView } from '@/store/slices/ui/ui-slice-hydration-sanitizers'
import { buildSetupSettingsSections } from '@/components/settings/navigation/settings-navigation-capability-sections'
import { buildWorkflowSettingsSections } from '@/components/settings/navigation/settings-navigation-workflow-sections'
import { getSidebarEntries } from '@/components/settings/appearance/appearance-sidebar-search'
import type { SettingsNavigationBuildOptions } from '@/components/settings/navigation/settings-navigation-build-options'
import { translate } from '@/i18n/i18n'

const initial = useAppStore.getState()

const navOptions: SettingsNavigationBuildOptions = {
  isMac: true,
  isWindows: false,
  isLocalWindowsHost: false,
  isWebClient: false,
  botsEnabled: true,
  hostQueuesMessages: false,
  managedBrowserCreationEnabled: true,
  mobileEmulatorCreationEnabled: true,
  showWorkspaceCardLayout: false,
  worktreeCardStyleInSettings: false,
  sidebarAppearanceInSettings: false,
  floatingWorkspaceInSettings: false,
  floatingWorkspaceShortcutsActive: false,
  isDev: false,
  optInOnlyExperiments: {
    agentDashboard: false
  },
  isLinearConnected: false,
  repos: [],
  bots: []
}

beforeEach(() => {
  useAppStore.setState(initial, true)
})

afterEach(() => {
  vi.restoreAllMocks()
  useAppStore.setState(initial, true)
})

describe('mobile UI feature gate (#115)', () => {
  it('defaults to hidden and blocks direct navigation, settings sections, and search entries while keeping mobile-emulator', () => {
    expect(mobileUiGate.MOBILE_UI_ENABLED).toBe(false)
    expect(mobileUiGate.isMobileUiEnabled()).toBe(false)

    useAppStore.getState().openMobilePage()
    expect(useAppStore.getState().activeView).toBe('terminal')

    expect(sanitizeHydratedActiveView('mobile', false)).toBe('terminal')

    useAppStore.getState().openSettingsTarget({ pane: 'mobile', repoId: null })
    expect(useAppStore.getState().settingsNavigationTarget).toBeNull()

    const setupSections = buildSetupSettingsSections(navOptions, translate)
    expect(setupSections.some((s) => s.id === 'mobile')).toBe(false)

    const workflowSections = buildWorkflowSettingsSections(navOptions, [], translate)
    expect(workflowSections.some((s) => s.id === 'mobile-emulator')).toBe(true)

    const sidebarTitles = getSidebarEntries().map((entry) => entry.title)
    expect(sidebarTitles.some((title) => /mobile/i.test(title))).toBe(false)
  })

  it('restores direct navigation, settings sections, and appearance search entry when enabled', async () => {
    vi.spyOn(mobileUiGate, 'isMobileUiEnabled').mockReturnValue(true)

    useAppStore.getState().openMobilePage()
    expect(useAppStore.getState().activeView).toBe('mobile')

    expect(sanitizeHydratedActiveView('mobile', false)).toBe('mobile')

    useAppStore.getState().openSettingsTarget({ pane: 'mobile', repoId: null })
    expect(useAppStore.getState().settingsNavigationTarget).toEqual({
      pane: 'mobile',
      repoId: null
    })

    const setupSections = buildSetupSettingsSections(navOptions, translate)
    expect(setupSections.some((s) => s.id === 'mobile')).toBe(true)

    vi.resetModules()
    const freshGate = await import('../../../../shared/feature-gates/mobile-ui')
    vi.spyOn(freshGate, 'isMobileUiEnabled').mockReturnValue(true)
    const { getSidebarEntries: getFreshSidebarEntries } =
      await import('@/components/settings/appearance/appearance-sidebar-search')
    const sidebarTitles = getFreshSidebarEntries().map((entry) => entry.title)
    expect(sidebarTitles.some((title) => /mobile/i.test(title))).toBe(true)
  })
})
