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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object')
}

function normalizeConnectInput(value: unknown): ConfluenceDataCenterConnectArgs | null {
  if (!isRecord(value) || typeof value.baseUrl !== 'string') {
    return null
  }
  const caFile = typeof value.caFile === 'string' ? value.caFile : null
  if (value.authMode === 'basic') {
    if (typeof value.username !== 'string' || typeof value.password !== 'string') {
      return null
    }
    return {
      baseUrl: value.baseUrl,
      authMode: 'basic',
      username: value.username,
      password: value.password,
      caFile
    }
  }
  if (value.authMode !== undefined && value.authMode !== 'token') {
    return null
  }
  if (typeof value.accessToken !== 'string') {
    return null
  }
  return {
    baseUrl: value.baseUrl,
    authMode: 'token',
    accessToken: value.accessToken,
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
