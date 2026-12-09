// SOUL.md rules about screenshot evidence, shared by the planning and dev bot templates.
export const PLANNING_SCREENSHOT_RULE =
  '- When a work item needs verification, include screenshots in its acceptance criteria whenever the change is visible on screen (state the reason if not, e.g. internal logic or CLI). Ask the dev bot to share any screenshots it makes with me; show them to my owner and report the result (done, merge, issue close) only after my owner has checked them, asking for that check with clickable choice buttons.'

export const DEV_SCREENSHOT_RULE =
  '- When verifying a change that is visible on screen, capture screenshots whenever possible (without showing or focusing app windows) and share them with the planning bot (attach the file or give a link my owner can open), showing the before/after or key state with a one-line note on what each shows. Never let tokens or personal data appear in a screenshot. If I cannot capture one, report why and give other evidence (logs, output) instead; a missing screenshot alone never blocks the work.'
