import { getAzureDevOpsAuthStatus } from '../azure-devops/client'
import { getBitbucketAuthStatus } from '../bitbucket/client'
import { getBitbucketDataCenterAuthStatus } from '../bitbucket-datacenter/client'
import { getGiteaAuthStatus } from '../gitea/client'
import type { PreflightStatus } from './agent-detection'

export type BitbucketDataCenterPreflightStatus = {
  configured: boolean
  authenticated: boolean
  account: string | null
  serverCount: number
}

type HostedReviewProviderAuth = Pick<
  PreflightStatus,
  'bitbucket' | 'bitbucketDataCenter' | 'azureDevOps' | 'gitea'
>

// A retry keeps the previous provider results instead of probing again.
export async function probeHostedReviewProviderAuth(
  previous?: HostedReviewProviderAuth | null
): Promise<HostedReviewProviderAuth> {
  if (previous) {
    const { bitbucket, bitbucketDataCenter, azureDevOps, gitea } = previous
    return { bitbucket, bitbucketDataCenter, azureDevOps, gitea }
  }
  const [bitbucket, bitbucketDataCenter, azureDevOps, gitea] = await Promise.all([
    getBitbucketAuthStatus(),
    getBitbucketDataCenterAuthStatus(),
    getAzureDevOpsAuthStatus(),
    getGiteaAuthStatus()
  ])
  return { bitbucket, bitbucketDataCenter, azureDevOps, gitea }
}
