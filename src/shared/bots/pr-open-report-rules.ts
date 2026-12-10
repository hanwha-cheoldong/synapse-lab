const PLANNING_TEMPLATE_ID = 'product-planning'

export function isPlanningBotTemplateId(templateId: string | undefined): boolean {
  return templateId === PLANNING_TEMPLATE_ID
}

export const DEV_BOT_PR_OPEN_REPORT_RULES: readonly string[] = [
  '- When I open a pull request for work the planning bot delegated, report to the planning bot once, right then, with the PR link, the check status, and whether I verified it manually (say plainly that I did not when I did not). Send it as `orca orchestration reply --id <delegation msg>` or `orca orchestration send --type handoff`; never `--type status`. Do not repeat it for later pushes; the merge/close report is still owed.'
]

export const PLANNING_BOT_PR_REPORT_RULES: readonly string[] = [
  '- When a dev bot reports that it opened a PR, ask my owner in Korean whether to merge it, with clickable choice buttons (the chat question tool; `Needs you` with `--ask` and `--option` when cards are unsupported or the run is automated), and show the PR link, check status, and whether manual verification was done. Never merge without my owner’s answer.'
]
