import { DESIGN_HARNESS_RULE } from './design-harness-rules'

export const DESIGN_REFERENCE_RULE =
  '- Load the `sample-design` skill whenever you design, mock up, specify tokens for, or visually review a screen; do not read its reference files for any other work.'

export const DESIGN_PREVIEW_RULES = [DESIGN_HARNESS_RULE, DESIGN_REFERENCE_RULE] as const
