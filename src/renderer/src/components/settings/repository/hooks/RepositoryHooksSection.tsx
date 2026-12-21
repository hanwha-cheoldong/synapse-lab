import {
  LEGACY_REPO_CONFIG_FILE_NAME,
  PREFERRED_REPO_CONFIG_FILE_NAME,
  type RepoConfigFileName
} from '../../../../../../shared/workspace-setup/repo-config-file'
import { useMemo, useState } from 'react'
import type {
  HookCommandSourcePolicy,
  OrcaHooks,
  RepoHookSettings,
  SetupAgentStartupPolicy,
  SetupRunPolicy
} from '../../../../../../shared/workspace-setup/orca-yaml-hook-types'
import {
  isProjectGroupHookTrustKey,
  type WorkspaceHookOwner
} from '../../../../../../shared/workspace-setup/hooks/workspace-hook-owner'
import { getSetupTrustContent } from '../../../../../../shared/workspace-setup/hooks/orca-hook-setup-config'
import { isOrcaHookRepoIdOnSeveralHosts } from '../../../../../../shared/workspace-setup/hooks/orca-hook-trust-entries'
import { reposForPairedHookTrustHost } from '@/runtime/repo-hooks/remote-orca-hook-trust'
import { Button } from '@/components/ui/button'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { isFolderRepo } from '../../../../../../shared/repository/repo-kind'
import { resolveHookCommandSourcePolicy } from '../../../../../../shared/workspace-setup/hooks/hook-command-source-policy'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { getRepositoryLocalCommandsSectionId } from '../repository-settings-targets'
import {
  getLocalHookFields,
  getLocalCommandSourcePolicyNotice,
  type HookYamlPresentation
} from './repository-hook-settings-draft'
import {
  LocalCommandSourceNotice,
  RepositoryHookScriptSetting
} from './RepositoryHookScriptSetting'
import {
  RepositoryHookCommandSourceSetting,
  RepositorySetupAgentStartupSetting,
  RepositorySetupRunPolicySetting
} from './RepositoryHookPolicySettings'
import type { YamlHooksState } from './RepositoryHooksYamlStatus'
import { OrcaYamlApprovalRow } from './OrcaYamlApprovalRow'
import { RepositoryIssueCommandRow } from './RepositoryIssueCommandRow'
import { useRepositoryHookSettingsDraft } from './use-repository-hook-settings-draft'
import {
  getRepositoryGitHooksSearchParts,
  getRepositoryHookScriptDescription
} from './repository-git-hooks-search-entries'

type RepositoryHooksSectionProps = {
  repo: WorkspaceHookOwner
  gitRepo?: Repo
  showArchive?: boolean
  yamlPresentation?: HookYamlPresentation
  setupExample?: string
  yamlHooks: OrcaHooks | null
  hasHooksFile: boolean
  hooksInspectionReady: boolean
  hooksInspectionError?: boolean
  mayNeedUpdate: boolean
  /** The file the host selected. Older hosts omit it. */
  configFileName?: RepoConfigFileName
  copiedTemplate: boolean
  forceVisible?: boolean
  onCopyTemplate: () => void
  onUpdateHookSettings: (settings: RepoHookSettings) => void
}

export function RepositoryHooksSection({
  repo,
  gitRepo,
  setupExample,
  showArchive = true,
  yamlPresentation,
  yamlHooks,
  hasHooksFile,
  hooksInspectionReady,
  hooksInspectionError = false,
  mayNeedUpdate,
  configFileName,
  copiedTemplate,
  forceVisible = false,
  onCopyTemplate,
  onUpdateHookSettings
}: RepositoryHooksSectionProps): React.JSX.Element {
  const t = useTranslate()
  const settingsSearchQuery = useAppStoreKey('settingsSearchQuery')
  const repos = useAppStoreKey('repos')
  const selectedHostId = getRepoExecutionHostId(repo)
  const isRepoIdOnSeveralHosts = useMemo(
    () =>
      isOrcaHookRepoIdOnSeveralHosts(reposForPairedHookTrustHost(repos, selectedHostId), repo.id),
    [repos, repo.id, selectedHostId]
  )
  const repoHostIdentity = `${selectedHostId}\0${repo.id}`
  const yamlState: YamlHooksState = !hooksInspectionReady
    ? 'checking'
    : hooksInspectionError
      ? 'error'
      : yamlHooks
        ? 'loaded'
        : hasHooksFile
          ? mayNeedUpdate
            ? 'update-available'
            : 'invalid'
          : 'missing'
  // With no file yet, name the one to create.
  const sharedFileName =
    configFileName ??
    (hasHooksFile ? LEGACY_REPO_CONFIG_FILE_NAME : PREFERRED_REPO_CONFIG_FILE_NAME)
  const {
    hookSettingsDraft,
    updateScriptDraft,
    commitScriptDraft,
    flushScriptDraftOnUnmount,
    updateHookSettingsPolicyDraft
  } = useRepositoryHookSettingsDraft({ repo, repoHostIdentity, onUpdateHookSettings })
  const isFolder = isFolderRepo(repo)
  const hookSearch = getRepositoryGitHooksSearchParts(repo, t)
  const localHookFields = getLocalHookFields(t, isFolder)
  const selectedSetupRunPolicy: SetupRunPolicy =
    hookSettingsDraft.setupRunPolicy ?? 'run-by-default'
  const selectedSetupAgentStartupPolicy: SetupAgentStartupPolicy =
    hookSettingsDraft.setupAgentStartupPolicy ?? 'start-immediately'
  const sharedSetupScript = yamlHooks?.scripts.setup
  const sharedArchiveScript = yamlHooks?.scripts.archive
  const hasSharedSetupScript = Boolean(sharedSetupScript?.trim())
  const hasSharedSetupTrust = Boolean(getSetupTrustContent(yamlHooks))
  const hasSharedArchiveScript = showArchive && Boolean(sharedArchiveScript?.trim())
  const hasSharedScript = hasSharedSetupTrust || hasSharedArchiveScript
  const isProjectGroupOwner = isProjectGroupHookTrustKey(repo.id)
  const showOrcaYamlApproval = !isRepoIdOnSeveralHosts
  const hasLocalScript = Boolean(
    hookSettingsDraft.scripts.setup?.trim() ||
    (showArchive && hookSettingsDraft.scripts.archive?.trim())
  )
  const selectedCommandSourcePolicy: HookCommandSourcePolicy = resolveHookCommandSourcePolicy(
    hookSettingsDraft.commandSourcePolicy,
    { hasLocalScript }
  )
  const localCommandSourceNotice = getLocalCommandSourcePolicyNotice(
    {
      hooksInspectionReady,
      currentPolicy: selectedCommandSourcePolicy,
      setupScript: hookSettingsDraft.scripts.setup,
      archiveScript: showArchive ? hookSettingsDraft.scripts.archive : undefined,
      hasSharedScript
    },
    t
  )
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)

  return (
    <div ref={flushScriptDraftOnUnmount}>
      <SettingsGroup
        title={
          isFolder
            ? t('components.settings.RepositoryHooksSection.folderTitle', 'Workspace hooks')
            : t('auto.components.settings.RepositoryHooksSection.01bdba296f', 'Worktree hooks')
        }
        description={
          !showArchive
            ? t(
                'settings.groupHooks.description',
                'Scripts that run in this folder when a workspace is created. Every workspace shares the folder. Local scripts are stored on this machine; `synapse-lab.yaml` scripts are shared with your team. Without `synapse-lab.yaml`, `orca.yaml` is used.'
              )
            : isFolder
              ? t(
                  'components.settings.RepositoryHooksSection.folderDescription',
                  'Scripts that run in this folder when a workspace is created or removed. Every workspace shares the folder. Local scripts are stored on this machine; `synapse-lab.yaml` scripts are shared with your team. Without `synapse-lab.yaml`, `orca.yaml` is used.'
                )
              : t(
                  'auto.components.settings.RepositoryHooksSection.8567127a40',
                  'Scripts that run when worktrees are created or archived. Local scripts are stored on this machine; `synapse-lab.yaml` scripts are shared with your team. Without `synapse-lab.yaml`, `orca.yaml` is used.'
                )
        }
      >
        {showOrcaYamlApproval ? (
          <OrcaYamlApprovalRow
            repoId={repo.id}
            hostId={selectedHostId}
            hasSharedScript={hasSharedScript && !isProjectGroupOwner}
            hasSharedSetup={hasSharedSetupTrust}
            forceVisible={forceVisible}
          />
        ) : null}
        <SearchableSetting
          title={t('auto.components.settings.RepositoryHooksSection.1ecf0b115a', 'Setup script')}
          description={getRepositoryHookScriptDescription(repo, 'setup', t)}
          className="py-4"
          forceVisible={forceVisible}
          keywords={hookSearch.setup.keywords}
        >
          <RepositoryHookScriptSetting
            key={`${repoHostIdentity}:setup`}
            field={localHookFields[0]}
            value={hookSettingsDraft.scripts.setup ?? ''}
            sharedFileName={sharedFileName}
            hasShared={hasSharedSetupScript}
            sharedScript={sharedSetupScript}
            onChange={(next) => updateScriptDraft('setup', next)}
            onCommit={commitScriptDraft}
            sectionId={getRepositoryLocalCommandsSectionId(repo.id)}
          />
          {setupExample ? (
            <div className="mt-3 space-y-2">
              <p className="text-settings-detail text-muted-foreground">
                {t(
                  'settings.groupHooks.example',
                  'Example: create a worktree in each repo (this machine only)'
                )}
              </p>
              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
                <code>{setupExample}</code>
              </pre>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    updateScriptDraft('setup', setupExample)
                    commitScriptDraft()
                  }}
                >
                  {t('settings.groupHooks.useExample', 'Use this example')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void window.api.ui.writeClipboardText(setupExample)}
                >
                  {t('common.copy', 'Copy')}
                </Button>
              </div>
            </div>
          ) : null}
        </SearchableSetting>
        <SearchableSetting
          title={t(
            'auto.components.settings.RepositoryHooksSection.1c17e751c4',
            'When to run setup'
          )}
          description={t(
            'auto.components.settings.RepositoryHooksSection.63e1783173',
            'Choose the default behavior when a setup script is available.'
          )}
          className="py-4"
          forceVisible={forceVisible}
          keywords={hookSearch.whenToRunSetup.keywords}
        >
          <RepositorySetupRunPolicySetting
            isFolder={isFolder}
            setupRunPolicy={selectedSetupRunPolicy}
            onRunPolicyChange={(setupRunPolicy) =>
              updateHookSettingsPolicyDraft({ setupRunPolicy })
            }
          />
        </SearchableSetting>
        <SearchableSetting
          title={t(
            'auto.components.settings.RepositoryHooksSection.waitForSetupBeforeAgent',
            'Wait for setup to complete before starting agent'
          )}
          className="py-4"
          forceVisible={forceVisible}
          keywords={hookSearch.whenToRunSetup.keywords}
        >
          <RepositorySetupAgentStartupSetting
            setupAgentStartupPolicy={selectedSetupAgentStartupPolicy}
            onStartupPolicyChange={(setupAgentStartupPolicy) =>
              updateHookSettingsPolicyDraft({ setupAgentStartupPolicy })
            }
          />
        </SearchableSetting>
        {showArchive ? (
          <SearchableSetting
            title={t(
              'auto.components.settings.RepositoryHooksSection.bfdb1266ce',
              'Archive script'
            )}
            description={getRepositoryHookScriptDescription(repo, 'archive', t)}
            className="py-4"
            forceVisible={forceVisible}
            keywords={hookSearch.archive.keywords}
          >
            <RepositoryHookScriptSetting
              key={`${repoHostIdentity}:archive`}
              field={localHookFields[1]}
              value={hookSettingsDraft.scripts.archive ?? ''}
              sharedFileName={sharedFileName}
              hasShared={hasSharedArchiveScript}
              sharedScript={sharedArchiveScript}
              onChange={(next) => updateScriptDraft('archive', next)}
              onCommit={commitScriptDraft}
            />
          </SearchableSetting>
        ) : null}
        {localCommandSourceNotice ? (
          <div data-settings-row="" className="py-4">
            <LocalCommandSourceNotice
              notice={localCommandSourceNotice}
              onSelectPolicy={(commandSourcePolicy) =>
                updateHookSettingsPolicyDraft({ commandSourcePolicy })
              }
            />
          </div>
        ) : null}
        {gitRepo && !isFolder ? (
          <RepositoryIssueCommandRow
            repo={gitRepo}
            sharedFileName={sharedFileName}
            repoHostIdentity={repoHostIdentity}
            forceVisible={forceVisible}
          />
        ) : null}
        <SearchableSetting
          title={t('auto.components.settings.RepositoryHooksSection.c9bc1bfd8f', 'Advanced')}
          description={t(
            'auto.components.settings.RepositoryHooksSection.610d90fdbd',
            'Command source and synapse-lab.yaml details.'
          )}
          className="py-4"
          forceVisible={forceVisible}
          keywords={hookSearch.advanced.keywords}
        >
          <RepositoryHookCommandSourceSetting
            setupOnly={!showArchive}
            sharedFileName={sharedFileName}
            yamlPresentation={yamlPresentation}
            searchQuery={settingsSearchQuery}
            selectedPolicy={selectedCommandSourcePolicy}
            yamlState={yamlState}
            yamlHooks={yamlHooks}
            copiedTemplate={copiedTemplate}
            onSelectPolicy={(commandSourcePolicy) =>
              updateHookSettingsPolicyDraft({ commandSourcePolicy })
            }
            onCopyTemplate={onCopyTemplate}
            isAdvancedOpen={isAdvancedOpen}
            onAdvancedOpenChange={setIsAdvancedOpen}
          />
        </SearchableSetting>
      </SettingsGroup>
    </div>
  )
}
