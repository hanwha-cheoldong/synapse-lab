import { runProcess } from '@orca/process-host'
import { RuntimeClientError } from '../runtime-client-error'
import { resetMacosTccPermission } from '../../macos-permissions/macos-tcc-reset'

export async function closeExistingPermissionHelpers(): Promise<void> {
  // Preserve concurrent status probes when replacing permission-setup helpers.
  const setupHelperPatterns = [
    'orca-computer-use-macos[[:space:]]+--permission([[:space:]]|$)',
    'orca-computer-use-macos[[:space:]]+--permissions([[:space:]]|$)'
  ]
  for (const pattern of setupHelperPatterns) {
    // Only actual completion permits a later launch; a timeout can settle before child exit.
    await runProcess({
      program: '/usr/bin/pkill',
      args: ['-f', pattern],
      timeoutMs: null,
      stdio: 'ignore'
    }).catch(() => undefined)
  }
}

export async function resetTccPermission(service: string, bundleId: string): Promise<void> {
  // TCC grants survive uninstall; explicitly reset the helper's stable bundle identity.
  const result = await resetMacosTccPermission(service, bundleId)
  if (!result.ok) {
    throw new RuntimeClientError(
      'accessibility_error',
      `Could not reset ${service}: ${result.detail}`
    )
  }
}
