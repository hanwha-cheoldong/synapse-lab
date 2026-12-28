import { DESIGN_HARNESS_RULE } from './design-harness-rules'

export const DESIGN_REFERENCE_RULE =
  '- Load the `sample-design` skill whenever you design, mock up, specify tokens for, or visually review a screen; do not read its reference files for any other work.'

export const WEB_DESIGN_CRAFT_RULE =
  '- When designing or visually reviewing a website or web app screen (not a native app screen), also load `web-design-craft` (skills/web-design-craft/SKILL.md in my bot home) after `sample-design`. It only fills gaps in opening screens, motion, imagery, copy and final checks; where the two differ, `sample-design` wins.'

export const DESIGN_PREVIEW_RULES = [DESIGN_HARNESS_RULE, DESIGN_REFERENCE_RULE] as const
