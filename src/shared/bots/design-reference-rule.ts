import { DESIGN_HARNESS_RULE } from './design-harness-rules'

export const DESIGN_REFERENCE_RULE =
  '- When designing or reviewing UI, consult the [Zapier design analysis](https://getdesign.md/zapier/design-md) and [component examples](https://getdesign.md/design-md/zapier/preview) as optional references, not an approved mockup. Consider warm cream backgrounds (#FFFEFB, #F8F4F0), dark brown text (#201515), orange for primary actions (#FF4F00), large headings and readable body text, thin borders and contrasting surfaces, 6px input and 12px button and card radii, status badges, a single column on mobile and explanatory illustrations. Prioritize approved mockups, the project design system, platform conventions and accessibility. Check button text contrast in particular. Briefly record which elements you chose and why in the design or review notes.'

export const DESIGN_PREVIEW_RULES = [DESIGN_HARNESS_RULE, DESIGN_REFERENCE_RULE] as const
