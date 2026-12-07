import { describe, expect, it } from 'vitest'
import {
  SYNAPSE_LAB_VERSION,
  formatSynapseLabDisplayVersion
} from '../../shared/app-display-version'
import { createGpuAccelerationAboutPanelOptions } from './gpu-acceleration-about-panel'

describe('createGpuAccelerationAboutPanelOptions', () => {
  it('TC6: formats About panel applicationVersion with Synapse Lab and Orca versions', () => {
    const options = createGpuAccelerationAboutPanelOptions({
      appName: 'Synapse Lab',
      appVersion: formatSynapseLabDisplayVersion('1.4.214'),
      platform: 'darwin',
      gpuFallbackActive: false,
      gpuFeatureStatus: null
    })
    expect(options.applicationVersion).toBe(`${SYNAPSE_LAB_VERSION} (Orca 1.4.214)`)
  })
})
