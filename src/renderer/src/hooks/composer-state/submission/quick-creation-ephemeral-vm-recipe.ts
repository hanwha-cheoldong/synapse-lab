import type { WorktreeCreationRequest } from '@/lib/workspace/creation/pending-worktree-creation'

type EphemeralVmRecipe = NonNullable<WorktreeCreationRequest['ephemeralVmRecipe']>

export function resolveQuickEphemeralVmRecipe(args: {
  repoId: string
  recipeId: string | null
  recipes: readonly { id: string; checkoutMode?: EphemeralVmRecipe['checkoutMode'] }[]
  projectId: string | null
}): WorktreeCreationRequest['ephemeralVmRecipe'] {
  if (!args.recipeId || args.projectId === null) {
    return undefined
  }
  const selectedRecipe = args.recipes.find((recipe) => recipe.id === args.recipeId)
  return {
    sourceRepoId: args.repoId,
    recipeId: args.recipeId,
    projectId: args.projectId,
    ...(selectedRecipe?.checkoutMode ? { checkoutMode: selectedRecipe.checkoutMode } : {})
  }
}
