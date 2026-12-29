import { ipcRenderer } from 'electron'
import type {
  ConfluenceDataCenterConnectArgs,
  ConfluenceDataCenterConnectResult,
  ConfluenceDataCenterConnectionStatus,
  ConfluenceDataCenterTestResult
} from '../../shared/confluence-datacenter/types'

export type ConfluenceDataCenterApi = {
  connect: (args: ConfluenceDataCenterConnectArgs) => Promise<ConfluenceDataCenterConnectResult>
  disconnect: () => Promise<void>
  status: () => Promise<ConfluenceDataCenterConnectionStatus>
  test: () => Promise<ConfluenceDataCenterTestResult>
}

export const confluenceDataCenterApi: ConfluenceDataCenterApi = {
  connect: (args) => ipcRenderer.invoke('confluence-datacenter:connect', args),
  disconnect: () => ipcRenderer.invoke('confluence-datacenter:disconnect'),
  status: () => ipcRenderer.invoke('confluence-datacenter:status'),
  test: () => ipcRenderer.invoke('confluence-datacenter:test')
}
