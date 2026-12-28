import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { isMobileUiEnabled } from '../../../../shared/feature-gates/mobile-ui'
import { isSynapseCloudUiEnabled } from '../../../../shared/feature-gates/synapse-account-ui'
import type { AppRailDestinationId } from './app-rail-destinations'

export function isAppRailDestinationAvailable(id: AppRailDestinationId): boolean {
  return (
    ((id !== 'plugins' && id !== 'wiki') || !isWebClientLocation()) &&
    (id !== 'artifacts' || isSynapseCloudUiEnabled('artifactSharing')) &&
    (id !== 'mobile' || isMobileUiEnabled())
  )
}
