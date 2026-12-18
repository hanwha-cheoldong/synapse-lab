export const POPULAR_SEARCHES: {
  breadcrumb: string[]
  title: string
  description: string
  url: string
}[] = [
  {
    breadcrumb: ['Documentation', 'The Orca Model', 'Worktrees'],
    title: 'Worktrees',
    description:
      "Every feature or bug gets its own on-disk copy of the repo via git worktree — parallel agents never step on each other's files.",
    url: '/docs/model/worktrees'
  },
  {
    breadcrumb: ['Working with Agents', 'Hot-swap Codex accounts'],
    title: 'Hot-swap Codex accounts',
    description:
      'Switch between multiple Codex or Claude accounts in one click to maximize tokens — no re-login, no config editing.',
    url: '/docs/agents/codex-hot-swap'
  },
  {
    breadcrumb: ['Browser & Design Mode', 'Design Mode'],
    title: 'Design Mode',
    description:
      'Click any UI element in the Orca browser — its HTML, computed styles, and screenshot drop straight into the agent chat.',
    url: '/docs/browser/design-mode'
  },
  {
    breadcrumb: ['Reviewing & Shipping Code', 'Annotate AI Diff'],
    title: 'Annotate AI Diff',
    description:
      'Leave inline comments on any line of an agent-generated hunk, then batch them back to the agent for revision.',
    url: '/docs/review/annotate-ai-diff'
  },
  {
    breadcrumb: ['Recipes', 'Race three agents on the same task'],
    title: 'Race three agents on the same task',
    description:
      'Same prompt, three worktrees, three different agents — pick the winning diff and throw the rest away.',
    url: '/docs/recipes/parallel-agents'
  },
  {
    breadcrumb: ['Working with Agents', 'Agent hooks & memory'],
    title: 'Agent hooks & memory',
    description:
      "Orca reads each repo's .claude/ and .codex/ config, runs your hooks on worktree create, and surfaces CLAUDE.md / AGENTS.md inline.",
    url: '/docs/agents/hooks-memory'
  },
  {
    breadcrumb: ['Recipes', 'Work on a remote machine over SSH'],
    title: 'Work on a remote machine over SSH',
    description:
      'Point Orca at any SSH target — a dev box, a GPU host, a cloud sandbox — and open remote repos or just folders. Same editor, same diff view, different compute.',
    url: '/docs/recipes/remote-worktrees'
  }
]
