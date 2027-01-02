import { defineMethod } from '../../../core'
import {
  GitAddToGitignore,
  GitCheckIgnored
} from '../../../../../../shared/rpc-contract/source-control/git-params'

export const GIT_IGNORE_METHODS = [
  defineMethod({
    name: 'git.checkIgnored',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'execution-host', teammate: { class: 'scoped', hostWindow: 'none' } },
    params: GitCheckIgnored,
    handler: async (params, { runtime }) =>
      runtime.checkRuntimeGitIgnoredPaths(params.worktree, params.paths)
  }),
  defineMethod({
    name: 'git.addToGitignore',
    permission: 'workspace',
    share: 'not-shared',
    callers: { phone: 'refused', teammate: { class: 'scoped', hostWindow: 'none' } },
    params: GitAddToGitignore,
    handler: async (params, { runtime }) =>
      runtime.addRuntimeGitPathToGitignore(params.worktree, params.relativePath, params.isDirectory)
  })
]
