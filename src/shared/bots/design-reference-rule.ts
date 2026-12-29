import { DESIGN_WORKFLOW_RULE } from './design-workflow-rules'

export const DESIGN_REFERENCE_RULE =
  '- Load the `sample-design` skill whenever you design, mock up, specify tokens for, or visually review a screen; do not read its reference files for any other work.'

export const WEB_DESIGN_CRAFT_RULE =
  '- When designing or visually reviewing a website or web app screen (not a native app screen), also load `web-design-craft` (skills/web-design-craft/SKILL.md in my bot home) after `sample-design`. It only fills gaps in opening screens, motion, imagery, copy and final checks; where the two differ, `sample-design` wins.'

export const GENERATE_ICONS_RULE =
  '- Only when asked to create or replace icons, load `generate-icons` (skills/generate-icons/SKILL.md in my bot home) and follow its "Rules for this bot" section first. Do not load it for ordinary screen design or review.'

export const DESIGN_PREVIEW_RULES = [DESIGN_WORKFLOW_RULE, DESIGN_REFERENCE_RULE] as const
