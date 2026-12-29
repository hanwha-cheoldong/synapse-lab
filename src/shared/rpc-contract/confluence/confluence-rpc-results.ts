import type {
  ConfluenceDataCenterConnectResult,
  ConfluenceDataCenterConnectionStatus,
  ConfluenceDataCenterTestResult,
  ConfluenceReadResult,
  ConfluenceSearchResult,
  ConfluenceSpaceListResult,
  ConfluenceWriteResult
} from '../../confluence-datacenter/types'

export type ConfluenceRpcResults = {
  'confluence.status': ConfluenceDataCenterConnectionStatus
  'confluence.test': ConfluenceDataCenterTestResult
  'confluence.connect': ConfluenceDataCenterConnectResult
  'confluence.disconnect': { ok: true }
  'confluence.spaces': ConfluenceSpaceListResult
  'confluence.search': ConfluenceSearchResult
  'confluence.read': ConfluenceReadResult
  'confluence.create': ConfluenceWriteResult
  'confluence.update': ConfluenceWriteResult
}
