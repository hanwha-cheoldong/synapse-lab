import { expect, it } from 'vitest'
import { computeValidatedBranchName } from './worktree-branch-name'

it('validates a custom prefix against the platform of the Git that creates the branch', () => {
  const settings = { branchPrefix: 'custom', branchPrefixCustom: 'team./feat' } as const
  expect(
    computeValidatedBranchName({ type: 'feat', description: 'x' }, settings, null, 'linux')
  ).toBe('team./feat/feat/x')
  expect(() =>
    computeValidatedBranchName({ type: 'feat', description: 'x' }, settings, null, 'win32')
  ).toThrow()
})
