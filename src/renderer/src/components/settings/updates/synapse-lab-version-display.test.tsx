// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SYNAPSE_LAB_VERSION,
  formatSynapseLabDisplayVersion,
  formatTargetDisplayVersion,
  splitSynapseLabDisplayVersion
} from '../../../../../shared/app-display-version'
import { formatClientEnvironmentInfo } from '../../../../../shared/feedback/client-environment-info'
import type { UpdateStatus } from '../../../../../shared/updater/update-status-types'
import { setRendererUiLanguage, translate } from '@/i18n/i18n'
import { TooltipProvider } from '../../ui/tooltip'
import { UpdateStatusRow } from './UpdateStatusRow'
import { getUpdateStatusRowModel } from './update-status-row-model'
import { detailsText } from './update-status-details-text'
import { UpdateAvailableSimpleContent } from '../../maintenance/update-card/UpdateAvailableCardContent'
import {
  UpdateDownloadingContent,
  UpdateReadyToInstallContent
} from '../../maintenance/update-card/UpdateDownloadCardContent'
import { RequiredUpdateRestartContent } from '../../maintenance/update-card/RequiredUpdateRestartContent'
import { UpdateCardStateContent } from '../../maintenance/update-card/UpdateCardStateContent'
import { MacosUpdateRequirementDialog } from '../../macos-update-requirement/MacosUpdateRequirementDialog'
import { appUpdateNotice } from '../../status-bar/attention/attention-update-notices'
import { getRemoteServerVersionDescription } from '../runtime-environments/updates/remote-server-update-entry-copy'
import {
  getRuntimeServerAvailableUpdateText,
  getRuntimeServerVersionText
} from '../runtime-environments/server-rows/runtime-server-row-presentation'
import { SessionHistoryComputerRow } from '../session-history/SessionHistoryComputerRow'

afterEach(async () => {
  cleanup()
  await setRendererUiLanguage('en')
  vi.restoreAllMocks()
})

const NOW = Date.parse('2026-12-03T00:00:00Z')

function renderUpdateRow(appVersion: string, status: UpdateStatus = { state: 'not-available' }) {
  const model = getUpdateStatusRowModel(status, {
    showManualRestart: false,
    retainedVersion: null,
    canSkipDelay: true,
    now: NOW
  })
  return render(
    <TooltipProvider>
      <UpdateStatusRow
        model={model}
        status={status}
        appVersion={appVersion}
        iconUrl="icon.png"
        onDownload={() => {}}
        onRestart={() => {}}
      />
    </TooltipProvider>
  )
}

describe('Synapse Lab version display (issue #152)', () => {
  it('TC1: running Orca-only version displays Synapse Lab <A> (Orca <O>) and never Synapse Lab <O>', () => {
    const { container } = renderUpdateRow('1.4.214')
    const text = container.textContent ?? ''
    expect(text).toContain(`Synapse Lab ${SYNAPSE_LAB_VERSION} (Orca 1.4.214)`)
    expect(text).not.toContain('Synapse Lab 1.4.214')
  })

  it('TC2: running prefixed dev build displays Synapse Lab <A> (Orca <O>-<suffix>) without duplicate prefix', () => {
    const raw = `${SYNAPSE_LAB_VERSION}-1.4.214-daily.202612030530`
    const { container } = renderUpdateRow(raw)
    const text = container.textContent ?? ''
    expect(text).toContain(`Synapse Lab ${SYNAPSE_LAB_VERSION} (Orca 1.4.214-daily.202612030530)`)
    expect(text).not.toContain(`${SYNAPSE_LAB_VERSION}-${SYNAPSE_LAB_VERSION}`)
    const versionBox = container.querySelector('[title]')
    expect(versionBox?.getAttribute('title')).toBe(
      `Synapse Lab ${SYNAPSE_LAB_VERSION} (Orca 1.4.214-daily.202612030530)`
    )
    expect(container.querySelector('.shrink-0')?.textContent).toContain(
      `Synapse Lab ${SYNAPSE_LAB_VERSION}`
    )
  })

  it('TC3: other builds with different Synapse Lab prefixes (including 0.1.9, 0.1.10, legacy 0.1) keep their own prefix', () => {
    const cases: [string, string][] = [
      ['0.1.2-1.4.214-daily.202612020530', 'Synapse Lab 0.1.2 (Orca 1.4.214-daily.202612020530)'],
      ['0.1.4-1.4.215', 'Synapse Lab 0.1.4 (Orca 1.4.215)'],
      ['0.1.9-1.4.214', 'Synapse Lab 0.1.9 (Orca 1.4.214)'],
      ['0.1.10-1.4.214', 'Synapse Lab 0.1.10 (Orca 1.4.214)'],
      ['0.1-1.4.214-daily.202611250000', 'Synapse Lab 0.1.0 (Orca 1.4.214-daily.202611250000)']
    ]
    for (const [target, expected] of cases) {
      cleanup()
      const { container } = renderUpdateRow('1.4.214', {
        state: 'available',
        version: target,
        changelog: null
      })
      const text = container.textContent ?? ''
      expect(text).toContain(`${expected} available`)
      expect(text).not.toContain(`Synapse Lab ${SYNAPSE_LAB_VERSION} (Orca ${target})`)
    }
  })

  it('TC4: unprefixed other build displays Orca <version> without Synapse Lab prefix', () => {
    const { container } = renderUpdateRow('1.4.214', {
      state: 'available',
      version: '1.4.215',
      changelog: null
    })
    const text = container.textContent ?? ''
    expect(text).toContain('Orca 1.4.215 available')
    expect(text).not.toContain('Synapse Lab 1.4.215')
    expect(text).not.toContain(`Synapse Lab ${SYNAPSE_LAB_VERSION} (Orca 1.4.215)`)
  })

  it('TC5: update cards, required restart, macOS dialog, status bar notice, and remote server copy follow rules in en and ko', async () => {
    const avail = render(
      <UpdateAvailableSimpleContent version="1.4.215" onUpdate={() => {}} onClose={() => {}} />
    )
    expect(avail.container.textContent).toContain('Orca 1.4.215 is ready.')
    expect(avail.container.textContent).not.toContain('Synapse Lab v1.4.215')
    cleanup()

    const dl = render(
      <UpdateDownloadingContent
        version="0.1.4-1.4.215"
        percent={50}
        changelog={null}
        prefersReducedMotion={false}
        mediaFailed={false}
        mediaLoaded={true}
        onMediaError={() => {}}
        onMediaLoad={() => {}}
        onCollapse={() => {}}
        showReleaseNotes={false}
      />
    )
    expect(dl.container.textContent).toContain('Synapse Lab 0.1.4 (Orca 1.4.215) is downloading.')
    cleanup()

    const ready = render(
      <UpdateReadyToInstallContent
        version="1.4.215"
        requiredByTeam
        onRestart={() => {}}
        onClose={() => {}}
      />
    )
    expect(ready.container.textContent).toContain('Your team requires Orca 1.4.215.')
    cleanup()

    const reqRestart = render(
      <RequiredUpdateRestartContent
        version="0.1.4-1.4.215"
        restart={{ phase: 'ready', deadlineAt: NOW + 60_000 }}
        onRestart={() => {}}
      />
    )
    expect(reqRestart.container.textContent).toContain(
      'Your team requires Synapse Lab 0.1.4 (Orca 1.4.215)'
    )
    cleanup()

    render(
      <MacosUpdateRequirementDialog
        open
        requirement={{ version: '1.4.215', minimumMacosVersion: '14.0' }}
        support={undefined}
        onOpenUrl={() => {}}
        onOpenChange={() => {}}
      />
    )
    expect(document.body.textContent).toContain('Orca 1.4.215 requires macOS 14.0 or later.')
    cleanup()

    const cardState = render(
      <UpdateCardStateContent
        status={{
          state: 'not-available',
          unsupportedSystemUpdate: { version: '0.1.4-1.4.215', minimumMacosVersion: '14.0' }
        }}
        changelog={null}
        errorCard={null}
        linuxPackageRecovery={null}
        isLocalBuild={false}
        hasStartedDownload={false}
        prefersReducedMotion={false}
        mediaFailed={false}
        mediaLoaded={false}
        onMediaError={() => {}}
        onMediaLoad={() => {}}
        onUpdate={() => {}}
        onInstallRetry={() => {}}
        onDismiss={() => {}}
        onCollapse={() => {}}
      />
    )
    expect(cardState.container.textContent).toContain(
      'Synapse Lab 0.1.4 (Orca 1.4.215) requires macOS 14.0 or later.'
    )
    cleanup()

    const details = detailsText(
      getUpdateStatusRowModel(
        {
          state: 'not-available',
          unsupportedSystemUpdate: { version: '1.4.215', minimumMacosVersion: '14.0' }
        },
        { showManualRestart: false, retainedVersion: null, canSkipDelay: true, now: NOW }
      ),
      {
        state: 'not-available',
        unsupportedSystemUpdate: { version: '1.4.215', minimumMacosVersion: '14.0' }
      },
      translate
    )
    expect(details).toContain('Orca 1.4.215 requires macOS 14.0 or later.')

    const notice = appUpdateNotice(
      { state: 'downloading', percent: 42, version: '1.4.215' },
      translate
    )
    expect(notice?.tooltip).toBe('Orca 1.4.215 downloading… 42%')

    expect(
      getRemoteServerVersionDescription(
        {
          environmentId: 'env-1',
          name: 'srv',
          phase: 'available',
          currentVersion: '1.4.214',
          targetVersion: '0.1.4-1.4.215',
          clientVersion: '1.4.214',
          progress: null,
          error: null,
          runtimeId: null,
          liveTabCount: 0,
          liveLeafCount: 0,
          support: null
        },
        translate
      )
    ).toBe('Orca 1.4.214 → Synapse Lab 0.1.4 (Orca 1.4.215)')

    expect(getRuntimeServerVersionText(undefined, '1.4.214', translate)).toBe('Orca 1.4.214')
    expect(
      getRuntimeServerAvailableUpdateText(
        {
          environmentId: 'env-1',
          name: 'srv',
          phase: 'available',
          currentVersion: '1.4.214',
          targetVersion: '0.1.4-1.4.215',
          clientVersion: '1.4.214',
          progress: null,
          error: null,
          runtimeId: null,
          liveTabCount: 0,
          liveLeafCount: 0,
          support: null
        },
        translate
      )
    ).toBe('Synapse Lab 0.1.4 (Orca 1.4.215) available')

    const historyRow = render(
      <SessionHistoryComputerRow
        kind="server"
        name="srv"
        version="1.4.214"
        checked
        onToggle={() => {}}
      />
    )
    expect(historyRow.container.textContent).toContain('Orca 1.4.214')
    expect(historyRow.container.textContent).not.toContain('Synapse Lab v1.4.214')
    cleanup()

    await setRendererUiLanguage('ko')
    const koNotice = appUpdateNotice(
      { state: 'downloading', percent: 42, version: '1.4.215' },
      translate
    )
    expect(koNotice?.tooltip).toBe('Orca 1.4.215 다운로드 중… 42%')
    const koAvail = render(
      <UpdateAvailableSimpleContent
        version="0.1.4-1.4.215"
        onUpdate={() => {}}
        onClose={() => {}}
      />
    )
    expect(koAvail.container.textContent).toContain('Synapse Lab 0.1.4 (Orca 1.4.215)')
  })

  it('TC6: display formatter and feedback environment info match UpdateStatusRow Synapse Lab version', () => {
    const feedback = formatClientEnvironmentInfo({
      appVersion: '1.4.214',
      platform: 'darwin',
      osRelease: '24.0.0',
      arch: 'arm64'
    })
    expect(formatSynapseLabDisplayVersion('1.4.214')).toBe(`${SYNAPSE_LAB_VERSION} (Orca 1.4.214)`)
    expect(feedback).toContain(`Synapse Lab: ${SYNAPSE_LAB_VERSION} (Orca 1.4.214)`)
  })

  it('TC7: version-independent helpers work across patch and minor bumps without hardcoded version', () => {
    expect(formatSynapseLabDisplayVersion('1.4.214', '0.2.0')).toBe('0.2.0 (Orca 1.4.214)')
    expect(formatSynapseLabDisplayVersion('0.2.0-1.4.214-daily.202612030530', '0.2.0')).toBe(
      '0.2.0 (Orca 1.4.214-daily.202612030530)'
    )
    expect(formatSynapseLabDisplayVersion('0.1-1.4.214-daily.202611250000', '0.2.0')).toBe(
      '0.2.0 (Orca 1.4.214-daily.202611250000)'
    )
    expect(splitSynapseLabDisplayVersion('0.2.0-1.4.214-daily.202612030530', '0.2.0')).toEqual({
      core: '0.2.0',
      suffix: ' (Orca 1.4.214-daily.202612030530)',
      full: '0.2.0 (Orca 1.4.214-daily.202612030530)'
    })
    expect(formatTargetDisplayVersion('0.1-1.4.214')).toEqual({
      brand: 'Synapse Lab',
      version: '0.1.0 (Orca 1.4.214)',
      fullLabel: 'Synapse Lab 0.1.0 (Orca 1.4.214)'
    })
  })
})
