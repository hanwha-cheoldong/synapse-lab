import {
  LEGACY_REPO_CONFIG_FILE_NAME,
  PREFERRED_REPO_CONFIG_FILE_NAME,
  type RepoConfigFileName
} from '../../../../../../shared/workspace-setup/repo-config-file'
import { useMemo, useState } from 'react'
import type {
  OrcaHooks,
  RepoHookSettings,
  SetupAgentStartupPolicy,
  SetupRunPolicy
} from '../../../../../../shared/workspace-setup/orca-yaml-hook-types'
import {
  isProjectGroupHookTrustKey,
  type WorkspaceHookOwner
} from '../../../../../../shared/workspace-setup/hooks/workspace-hook-owner'
import { isOrcaHookRepoIdOnSeveralHosts } from '../../../../../../shared/workspace-setup/hooks/orca-hook-trust-entries'
import { reposForPairedHookTrustHost } from '@/runtime/repo-hooks/remote-orca-hook-trust'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { isFolderRepo } from '../../../../../../shared/repository/repo-kind'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { getRepositoryLocalCommandsSectionId } from '../repository-settings-targets'
import { getLocalHookFields, type HookYamlPresentation } from './repository-hook-settings-draft'
import { repositoryHookPolicyView, repositoryYamlHooksState } from './repository-hooks-section-view'
import {
  LocalCommandSourceNotice,
  RepositoryHookScriptSetting
} from './RepositoryHookScriptSetting'
import {
  RepositoryHookCommandSourceSetting,
  RepositorySetupAgentStartupSetting,
  RepositorySetupRunPolicySetting
} from './RepositoryHookPolicySettings'
import { RepositorySetupScriptExample } from './RepositorySetupScriptExample'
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
  onUpdateHookSettings: (settings: RepoHookSettings) => void | Promise<unknown>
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
  const yamlState = repositoryYamlHooksState({
    yamlHooks,
    hasHooksFile,
    hooksInspectionReady,
    hooksInspectionError,
    mayNeedUpdate
  })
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
  const hookPolicy = repositoryHookPolicyView({
    hookSettingsDraft,
    yamlHooks,
    hooksInspectionReady,
    showArchive,
    t
  })
  const isProjectGroupOwner = isProjectGroupHookTrustKey(repo.id)
  const showOrcaYamlApproval = !isRepoIdOnSeveralHosts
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
            hasSharedScript={hookPolicy.hasSharedScript && !isProjectGroupOwner}
            hasSharedSetup={hookPolicy.hasSharedSetupTrust}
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
            hasShared={hookPolicy.hasSharedSetupScript}
            sharedScript={yamlHooks?.scripts.setup}
            sharedFileName={sharedFileName}
            onChange={(next) => updateScriptDraft('setup', next)}
            onCommit={commitScriptDraft}
            sectionId={getRepositoryLocalCommandsSectionId(repo.id)}
          />
          {setupExample ? (
            <RepositorySetupScriptExample
              script={setupExample}
              onUse={() => {
                updateScriptDraft('setup', setupExample)
                commitScriptDraft()
              }}
            />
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
              hasShared={hookPolicy.hasSharedArchiveScript}
              sharedScript={yamlHooks?.scripts.archive}
              sharedFileName={sharedFileName}
              onChange={(next) => updateScriptDraft('archive', next)}
              onCommit={commitScriptDraft}
            />
          </SearchableSetting>
        ) : null}
        {hookPolicy.localCommandSourceNotice ? (
          <div data-settings-row="" className="py-4">
            <LocalCommandSourceNotice
              notice={hookPolicy.localCommandSourceNotice}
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
            selectedPolicy={hookPolicy.commandSourcePolicy}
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
