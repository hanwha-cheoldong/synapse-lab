import type { WorktreeCreationRequest } from '@/lib/workspace/creation/pending-worktree-creation'
import type { ComposerGroups } from '../composer-groups'

type EphemeralVmRecipe = NonNullable<WorktreeCreationRequest['ephemeralVmRecipe']>

export function resolveQuickEphemeralVmRecipe(args: {
  repoId: string
  recipeId: string | null
  recipes: readonly { id: string; checkoutMode?: EphemeralVmRecipe['checkoutMode'] }[]
  target: ComposerGroups['runtimeTargetSelection']['selectedWorkspaceTarget']
}): WorktreeCreationRequest['ephemeralVmRecipe'] {
  if (!args.recipeId || args.target.status !== 'ready') {
    return undefined
  }
  const selectedRecipe = args.recipes.find((recipe) => recipe.id === args.recipeId)
  return {
    sourceRepoId: args.repoId,
    recipeId: args.recipeId,
    projectId: args.target.target.projectId,
    ...(selectedRecipe?.checkoutMode ? { checkoutMode: selectedRecipe.checkoutMode } : {})
  }
}
