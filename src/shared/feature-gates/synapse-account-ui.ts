/** Central feature gate for Synapse Lab Account and Cloud-dependent UI (#191). */
export const SYNAPSE_CLOUD_UI_ENABLED: boolean = false

export type SynapseCloudUiFeature =
  | 'accountSettings'
  | 'accountRailMenu'
  | 'unexpectedSignoutCard'
  | 'artifactSharing'
  | 'skillSharing'
  | 'botSharing'
  | 'botCloudConnectors'

export function isSynapseCloudUiEnabled(_feature?: SynapseCloudUiFeature): boolean {
  return SYNAPSE_CLOUD_UI_ENABLED
}
