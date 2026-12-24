import { SAMPLE_DESIGN_NOTICE } from './sample-design-license'
import { DESIGN_MD_GUIDE } from './sample-design-source-guide'
import { DESIGN_MD_TOKENS } from './sample-design-source-tokens'

export const SKILL = `---
name: sample-design
description: Default visual design baseline (DESIGN.md) with exact colors, type scale, spacing, radii, components and do/don't rules, plus a mobile app supplement. Load whenever you design, mock up, specify tokens for, or visually review a screen.
---

# Default design baseline

## Read before working
1. \`references/DESIGN.md\`: read the whole file, not an excerpt. Never edit it during design work. Its token names and values are the baseline.
2. \`references/mobile-supplement.md\`: read for any mobile app or mobile web screen, dark theme, status color, Korean text, or contrast question. It covers what the source lacks.

If either file cannot be read, say so and mark the affected work unverified. Do not reconstruct values from memory.

## Which rule wins
1. Mandatory client or public-sector rules (for example KRDS through \`korea-si\`) and accessibility
2. Owner-approved mockups and the approved design contract
3. The project's own design system
4. Platform conventions (Material, Apple HIG) for navigation, system controls and gestures
5. This baseline: the supplement where it explicitly adjusts the source, otherwise \`DESIGN.md\`

With no project design system, this baseline is the default, not an optional reference. With one, use this only to fill gaps, and say which gaps. A conflict within 1-3 goes to the initiating planner.

The baseline is not an approved mockup. Its use does not replace owner approval of a design.

## When designing
- Name the token and its value for every color, text style, spacing, radius and component, e.g. \`rounded.md\` (12px).
- Check the result against the source's Do's and Don'ts.
- Do not copy any third-party brand's logo, name, illustrations or copy.
- The source describes marketing pages. Do not force hero bands, footers or pricing cards into app screens.

## When reviewing
- Compare against the approved design first. Report a baseline difference as a defect only if the contract adopts the baseline; otherwise as a suggestion.
- For each finding give the screen, the token, the expected value, the observed value and its evidence. Values estimated from a screenshot are estimates; say so.

## Record
In the design or review note, list: baseline used (yes, gaps only, or no), tokens adopted, deviations with reasons, and unverified items.
`

const MOBILE_SUPPLEMENT = `# Mobile supplement

These are our own defaults for what \`DESIGN.md\` does not cover. They are not values from \`DESIGN.md\`. Present them as proposals until the owner approves the design that uses them. Contrast figures were calculated with the WCAG 2.x formula.

## Contrast
| Pair | Ratio | Use |
|---|---|---|
| \`on-primary\` #fffefb on \`primary\` #ff4f00 | 3.27 | Fails 4.5 for normal text, including the source's 18px/600 button label |
| \`ink\` #201515 on \`primary\` #ff4f00 | 5.40 | Default label for orange buttons |
| #fffefb on #c93f00 | 4.96 | Alternative when a light label is required |
| \`primary\` as text on \`canvas\` / \`canvas-soft\` | 3.27 / 3.01 | Not for normal text; use #c93f00 (4.96 / 4.57) |
| \`body\` #605d52 on \`canvas\` / \`canvas-soft\` | 6.54 / 6.03 | Body text |
| \`body-mid\` #939084 on \`canvas\` / \`canvas-soft\` | 3.17 / 2.92 | Not for text that must be read; use \`body\` |
| \`mute\` #c5c0b1 on \`canvas\` | 1.80 | Decorative dividers only, never text or the only edge of a control |

Targets: 4.5 for normal text; 3.0 for large text (24px and up, or bold 18.66px and up), icons and control edges. The orange-button label is the one deliberate change to the source; state it in the design note.

## Text sizes
Marketing sizes are too large for app screens. Starting points on a phone:

| Role | Size / line height | Weight |
|---|---|---|
| Large screen title | 28 / 36 | 600 |
| Screen or section title | 20 / 28 | 600 |
| Body, input, list title | 16 / 24 | 400 or 600 |
| Button | 16 / 24 | 600 |
| Secondary text | 14 / 20 | 400 |
| Tab label, badge | 12 / 16 | 500 |

Use sp on Android, Dynamic Type on iOS, rem on the web. Check at 200% text size: no clipping, no lost actions. Keep web inputs at 16px or more so iOS Safari does not zoom.

## Korean text
- Inter has no Hangul. Use Pretendard or the platform font (Noto Sans KR, Apple SD Gothic Neo) for Korean; confirm the font license before bundling. In closed networks bundle fonts instead of loading them from a CDN.
- Do not apply the source's letter spacing (+1px, -0.5px, -0.6px) to Hangul; use 0. Uppercase eyebrows have no Korean equivalent: use weight or color.
- Line height at least 1.4 for Hangul body text. On the web use \`word-break: keep-all\` with \`overflow-wrap: anywhere\`.
- Check every screen in both Korean and English.

## Layout and touch
- Side margin 16 on phones, 24 from 600dp; spacing from the source scale. Single column on phones; adapt from 600dp instead of stretching.
- Touch targets at least 48dp (Android), 44pt (iOS), 44px (mobile web), 8 apart. The source's \`button-text\` is about 30px tall: enlarge its touch area.
- Respect safe areas, system bars and the on-screen keyboard. The main action stays reachable with the keyboard open.
- Use platform navigation, back behavior, pickers and permission dialogs; apply only color, type and shape to them.

## Components missing from the source
| Component | Default |
|---|---|
| Top app bar | \`canvas\`, \`ink\` title and icons, no shadow; hairline \`mute\` when content scrolls under |
| Bottom tabs | 3-5 items, \`canvas\`, labels always shown. Selected: \`ink\` label plus \`primary\` indicator. Unselected: \`body\` |
| Bottom sheet | \`canvas\`, top corners \`rounded.md\`, 24 padding, visible close control as well as swipe |
| Dialog | \`canvas\`, \`rounded.md\`, at most two actions, destructive action named by its verb |
| List row | at least 56 high, 16 side padding, \`mute\` divider |
| Input | source \`text-input\`, label always visible, error text below. Focus: 2px \`ink\` border |
| Toast or snackbar | \`ink\` surface, \`on-primary\` text, clear of tabs and keyboard; never the only place an error appears |
| Loading | skeleton in \`canvas-soft\`, progress indicator for actions |
| Empty / error / offline | what happened, then one recovery action. No retry if the API forbids it |
| Pressed / disabled | visible pressed state; disabled also marked for assistive technology, with the reason nearby when unclear |

One orange primary button per screen area.

## Status colors
The source has none and allows no second accent. These are for status only, never decoration, and always with an icon or words.

| Status | Light, on \`canvas\` | Dark, on #201515 |
|---|---|---|
| Error | #b3261e (6.48) | #ffb4a9 (10.47) |
| Success | #2e6b3a (6.35) | #9fd6a5 (10.71) |
| Warning | #7a5200 (6.86) | #f0c36a (10.78) |

Orange means "primary action", so do not use it for warnings.

## Dark theme
| Role | Value | Contrast |
|---|---|---|
| Background | #201515 | - |
| Raised surface | #2f2a26 | - |
| Main text | #fffefb | 17.65 on background, 14.07 on surface |
| Secondary text | #c5c0b1 | 9.79 on background, 7.80 on surface |
| Primary button | #ff4f00 with #201515 label | 5.40 |

Do not use \`body-mid\` for text on the raised surface (4.43). Specify both themes, or state that the product supports only one.

## Motion
No motion values in the source: use platform defaults and honor the reduced-motion setting.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/DESIGN.md': DESIGN_MD_TOKENS + DESIGN_MD_GUIDE,
  'references/mobile-supplement.md': MOBILE_SUPPLEMENT,
  'references/license.md': SAMPLE_DESIGN_NOTICE
}
