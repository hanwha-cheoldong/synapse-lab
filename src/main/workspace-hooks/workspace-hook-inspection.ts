import { parseRepoConfigFile } from '../../shared/workspace-setup/orca-yaml'
import { PrioritySemaphore } from '../../shared/concurrency/priority-semaphore'
import { readNodeFileWithinLimit } from '../../shared/file-content/node-bounded-file-reader'
import { scopeHooksToRepoKind } from '../../shared/folder-workspaces/folder-workspace-hooks'
import { ORCA_YAML_TOP_LEVEL_KEYS } from '../../shared/workspace-setup/orca-yaml-top-level-keys'
import { MAX_ORCA_YAML_BYTES } from '../../shared/workspace-setup/orca-yaml-file-limit'
import type { WorkspaceHookOwner } from '../../shared/workspace-setup/hooks/workspace-hook-owner'
import { blockedWslDistroForPath } from '../wsl/filesystem/wsl-unc-access-gate'
import { wslBridgeOfflineDistroOfPath } from '../wsl/host-lifecycle/wsl-bridge-offline'
import { findWorkspaceConfigFile } from './repo-config-read'
import { iterateLfScriptLines } from './setup-runner-script-lines'

// Unknown keys suggest a newer config format; let the UI offer an update.
const RECOGNIZED_ORCA_YAML_KEYS = new Set<string>(ORCA_YAML_TOP_LEVEL_KEYS)

function hasUnrecognizedOrcaYamlKeys(content: string): boolean {
  for (const line of iterateLfScriptLines(content)) {
    // A bare key: is valid YAML when its block value follows on the next line.
    const match = line.match(/^([A-Za-z][A-Za-z0-9_-]*):(\s|$)/)
    if (match != null && !RECOGNIZED_ORCA_YAML_KEYS.has(match[1])) {
      return true
    }
  }
  return false
}

// Settings checks multiple repos at once. Keep libuv workers free for unrelated I/O.
const hookInspectionSlots = new PrioritySemaphore(2)

export async function inspectWorkspaceHooks(
  repo: Pick<WorkspaceHookOwner, 'path' | 'kind'>,
  background?: boolean
) {
  // An offline bridge project's orca.yaml is reached only over 9P (slice 10): no hooks, as loadHooks.
  if (wslBridgeOfflineDistroOfPath(repo.path)) {
    return { status: 'ok' as const, hasHooks: false, hooks: null, mayNeedUpdate: false }
  }
  const release = await hookInspectionSlots.acquire(background ? 1 : 0)
  try {
    // A distro can stop while this inspection waits for a slot.
    const blocked = background ? await blockedWslDistroForPath(repo.path) : null
    if (blocked) {
      return {
        status: 'error' as const,
        hasHooks: false,
        hooks: null,
        mayNeedUpdate: false,
        unavailable:
          blocked.state === 'stopped'
            ? ('wsl-distro-stopped' as const)
            : ('wsl-distro-unverifiable' as const)
      }
    }
    return { status: 'ok' as const, ...(await readWorkspaceHookConfig(repo)) }
  } finally {
    release()
  }
}

async function readWorkspaceHookConfig(repo: Pick<WorkspaceHookOwner, 'path' | 'kind'>) {
  const file = await findWorkspaceConfigFile(repo.path)
  if (!file) {
    return { hasHooks: false, hooks: null, mayNeedUpdate: false }
  }
  const configFileName = file.fileName
  let content: string
  try {
    const { buffer } = await readNodeFileWithinLimit(file.path, MAX_ORCA_YAML_BYTES, {
      regularFileOnly: true
    })
    content = buffer.toString('utf-8')
  } catch {
    // Present but unreadable (a dangling symlink too): report that file as unusable.
    return { hasHooks: true, hooks: null, mayNeedUpdate: false, configFileName }
  }

  const hooks = scopeHooksToRepoKind(repo, parseRepoConfigFile(content, configFileName))
  return {
    hasHooks: true,
    hooks,
    mayNeedUpdate: !hooks && hasUnrecognizedOrcaYamlKeys(content),
    configFileName
  }
}
