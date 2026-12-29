import { defineMethod } from '../../../core'
import { assertIntegrationCredentialCaller } from '../../../callers/integration-credential-caller'
import {
  ConfluenceConnectParams,
  ConfluenceCreateParams,
  ConfluenceReadParams,
  ConfluenceSearchParams,
  ConfluenceSpacesParams,
  ConfluenceUpdateParams
} from '../../../../../../shared/rpc-contract/confluence/confluence-params'
import { confluenceDataCenterConnectFailure } from '../../../../../../shared/confluence-datacenter/types'
import {
  connectConfluenceDataCenter,
  disconnectConfluenceDataCenter,
  getConfluenceDataCenterConnectionStatus,
  resolveConfluenceDataCenterAuth,
  testConfluenceDataCenterConnection
} from '../../../../../confluence-datacenter/credential-connection'
import {
  createConfluencePage,
  listConfluenceSpaces,
  readConfluencePage,
  searchConfluencePages,
  updateConfluencePage
} from '../../../../../confluence-datacenter/api'

const CREDENTIAL_WRITE_REFUSAL =
  'Change Confluence Data Center credentials in Settings > Integrations.'

export const CONFLUENCE_METHODS = [
  defineMethod({
    name: 'confluence.status',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: null,
    // Metadata only: status never decrypts or returns secret credentials.
    handler: async () => getConfluenceDataCenterConnectionStatus()
  }),
  defineMethod({
    name: 'confluence.test',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: null,
    handler: async () => testConfluenceDataCenterConnection()
  }),
  defineMethod({
    name: 'confluence.connect',
    permission: 'accounts-admin',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceConnectParams,
    handler: async (params, ctx) => {
      assertIntegrationCredentialCaller(ctx, CREDENTIAL_WRITE_REFUSAL)
      return connectConfluenceDataCenter(params)
    }
  }),
  defineMethod({
    name: 'confluence.disconnect',
    permission: 'accounts-admin',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: null,
    handler: async (_params, ctx) => {
      assertIntegrationCredentialCaller(ctx, CREDENTIAL_WRITE_REFUSAL)
      await disconnectConfluenceDataCenter()
      return { ok: true as const }
    }
  }),
  defineMethod({
    name: 'confluence.spaces',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceSpacesParams,
    handler: async (params) => {
      const auth = await resolveConfluenceDataCenterAuth()
      if (!auth) {
        return confluenceDataCenterConnectFailure('notConfigured')
      }
      return listConfluenceSpaces(auth, params ?? {})
    }
  }),
  defineMethod({
    name: 'confluence.search',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceSearchParams,
    handler: async (params) => {
      const auth = await resolveConfluenceDataCenterAuth()
      if (!auth) {
        return confluenceDataCenterConnectFailure('notConfigured')
      }
      return searchConfluencePages(auth, params)
    }
  }),
  defineMethod({
    name: 'confluence.read',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceReadParams,
    handler: async (params) => {
      const auth = await resolveConfluenceDataCenterAuth()
      if (!auth) {
        return confluenceDataCenterConnectFailure('notConfigured')
      }
      return readConfluencePage(auth, params)
    }
  }),
  defineMethod({
    name: 'confluence.create',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceCreateParams,
    handler: async (params) => {
      const auth = await resolveConfluenceDataCenterAuth()
      if (!auth) {
        return confluenceDataCenterConnectFailure('notConfigured')
      }
      return createConfluencePage(auth, params)
    }
  }),
  defineMethod({
    name: 'confluence.update',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: 'refused' },
    params: ConfluenceUpdateParams,
    handler: async (params) => {
      const auth = await resolveConfluenceDataCenterAuth()
      if (!auth) {
        return confluenceDataCenterConnectFailure('notConfigured')
      }
      return updateConfluencePage(auth, params)
    }
  })
]
