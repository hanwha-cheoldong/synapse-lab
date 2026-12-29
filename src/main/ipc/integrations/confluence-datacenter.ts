import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import {
  connectConfluenceDataCenter,
  disconnectConfluenceDataCenter,
  getConfluenceDataCenterConnectionStatus,
  testConfluenceDataCenterConnection
} from '../../confluence-datacenter/credential-connection'
import {
  confluenceDataCenterConnectFailure,
  type ConfluenceDataCenterConnectArgs,
  type ConfluenceDataCenterConnectResult,
  type ConfluenceDataCenterConnectionStatus,
  type ConfluenceDataCenterTestResult
} from '../../../shared/confluence-datacenter/types'

function normalizeConnectInput(value: unknown): ConfluenceDataCenterConnectArgs | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const raw = value as Record<string, unknown>
  if (typeof raw.baseUrl !== 'string') {
    return null
  }
  const caFile = typeof raw.caFile === 'string' ? raw.caFile : null
  if (raw.authMode === 'basic') {
    if (typeof raw.username !== 'string' || typeof raw.password !== 'string') {
      return null
    }
    return {
      baseUrl: raw.baseUrl,
      authMode: 'basic',
      username: raw.username,
      password: raw.password,
      caFile
    }
  }
  if (raw.authMode !== undefined && raw.authMode !== 'token') {
    return null
  }
  if (typeof raw.accessToken !== 'string') {
    return null
  }
  return {
    baseUrl: raw.baseUrl,
    authMode: 'token',
    accessToken: raw.accessToken,
    caFile
  }
}

export function registerConfluenceDataCenterHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle(
    'confluence-datacenter:connect',
    async (_event, args: unknown): Promise<ConfluenceDataCenterConnectResult> => {
      const input = normalizeConnectInput(args)
      if (!input) {
        return confluenceDataCenterConnectFailure('invalidInput')
      }
      return connectConfluenceDataCenter(input)
    }
  )

  ipc.handle('confluence-datacenter:disconnect', async (): Promise<void> => {
    await disconnectConfluenceDataCenter()
  })

  ipc.handle(
    'confluence-datacenter:status',
    async (): Promise<ConfluenceDataCenterConnectionStatus> => {
      return getConfluenceDataCenterConnectionStatus()
    }
  )

  ipc.handle('confluence-datacenter:test', async (): Promise<ConfluenceDataCenterTestResult> => {
    return testConfluenceDataCenterConnection()
  })
}
