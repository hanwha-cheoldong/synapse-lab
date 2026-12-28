import { DEMOLAB_LICENSE_FILES } from './demolab-apache-license'

export const SKILL = `---
name: web-design-craft
description: Web page craft rules that fill gaps in sample-design - opening screen by page type, motion, imagery, copy, and a pre-delivery checklist. Load when designing or visually reviewing a website or web app screen. Not for native mobile app screens.
license: Apache-2.0
---

# Web design craft

Supplements \`sample-design\` for websites and web apps, including mobile web. Do not apply it to native Android, iOS or desktop app screens.

## Which rule wins
Follow the order in \`sample-design\`. This skill comes last, after \`DESIGN.md\` and its mobile supplement. Use it only where those are silent.

\`sample-design\` decides these, so do not raise them as problems: cream canvas and palette, Inter, type scale and number of sizes, split desktop hero, uppercase eyebrow, status badges, radii, buttons and cards. If the owner asks for a different look, record it as an owner requirement; do not switch on your own.

## Opening screen by page type
- News, blogs, dashboards, consoles, documentation, search, directories, tools and resumes open directly in the content or workspace. Do not put a marketing hero above it.
- Brand, product, store, event, portfolio and long-form story pages may use a hero. Lay it out per \`DESIGN.md\`.
- Hero copy: headline, 1-2 short supporting lines (about 25 words; in Korean, keep it to two lines at desktop width) and one clear primary action.
- Do not add a strip of 3-4 statistics under the hero unless the brief supplies real, sourced figures that matter to the decision.
- Carry the same care down to the footer. Vary section layouts instead of repeating three-column card rows.

## Navigation and layout
- Keep desktop navigation on one line, with the brand name stronger than the links.
- A fixed header needs a clear surface once the page scrolls, so content does not collide with it.
- One primary action per content section. Add a second only when the task has two real choices.
- For modes, sizes, filters and settings use segmented controls, tabs, radios, switches or selects, not rows of buttons.
- Group with whitespace, dividers or surface tint. Do not nest cards inside cards.
- Keep long body text to about 65 characters per line in English. For Korean, start near 35-40 characters and check it on screen (our own proposal).
- Use tabular numerals for prices, timers and counts.

## Imagery
- Skip decorative photos in dense workspaces.
- Use a different visual for each item, with consistent light and palette, at the aspect ratio of its container.
- Leave calm space where text sits on an image and check the contrast there.
- Without an image tool, specify the image (subject, ratio, crop, text area) or use simple SVG. Never invent image URLs.

## Motion
- UI transitions: 140-240ms, ease-out such as \`cubic-bezier(0.22, 1, 0.36, 1)\`. Name the animated properties; prefer transform and opacity.
- No idle looping movement. Text must be readable at rest, never dependent on an animation to appear.
- Use scroll effects only when they explain the content. Keep native scrolling in tools, feeds and data views.
- Always specify the reduced-motion version.

## Copy
- Say what the product does and how it helps. Lead headings with the benefit, not a raw specification.
- Cut filler ("seamless", "elevate", "reimagined"; in Korean "혁신적인", "차원이 다른") and comments about the design itself.
- No decorative 01/02 numbering unless it is a real sequence. No fake "LIVE" dots or "SCROLL" cues.
- Never invent figures, reviews or customer names. Keep owner-supplied text verbatim.

## Checklist before delivery or in review
- [ ] The opening screen fits the page type
- [ ] One primary action per section; no nested cards; no fabricated figures or status
- [ ] Motion values, animated properties and the reduced-motion version are specified
- [ ] Text contrast meets 4.5:1, including text on images
- [ ] Desktop first view, desktop lower sections and a 390x844 mobile view were all checked
- [ ] No horizontal overflow, clipped words or overlaps; navigation stays on one line on desktop
- [ ] Korean and English text both fit

Without rendered screenshots, mark the visual items unverified. Report findings from this skill as suggestions unless the approved contract adopts it.

## Source
Adapted from \`gemini-frontend-design\` 1.0.0 in https://github.com/google-gemini/demolab (commit 19edd061dae1c4d792928177b7b8a16f0de8e7b6), by Google Gemini, Apache License 2.0; full text in \`references/LICENSE-APACHE-2.0.txt\`. Modified: shortened, rules that conflict with \`sample-design\` removed, Korean text, review and evidence rules added.
`

export const SKILL_FILES = DEMOLAB_LICENSE_FILES
