export const SKILL = `---
name: mobile-web-design-a11y
description: Web design quality, responsive layout, and accessibility for Mobile Web — anti-template UI standards, mobile-to-desktop responsive layouts, 100dvh/safe-area ergonomics, >=44px touch targets, WCAG 2.2 AA, and 400% zoom reflow.
---

# Mobile Web Design Quality, Ergonomics & Accessibility

## 1. Anti-Template Design Quality
Do not ship generic template-looking UI:
- Pick an intentional visual direction, typography pairing, and semantic color system (avoid default gray-on-white boilerplate or uniform card grids with no hierarchy).
- Design explicit **active/pressed**, **focus-visible**, **loading**, and **empty** states (touch devices lack hover, so pressed/active feedback is essential; add hover as an extra on mouse devices).
- Maintain stable layout dimensions for cards, sheets, and toolbars so dynamic content never causes layout shifts.

## 2. Mobile Viewport, Safe Area & Touch Ergonomics
- **Dynamic Viewport**: Prefer \`100dvh\` / \`svh\` over \`100vh\` so iOS Safari/Android browser toolbars and virtual keyboards never clip sticky footers or primary CTAs.
- **Safe Area Insets**: Configure \`viewport-fit=cover\` and apply \`env(safe-area-inset-top)\`, \`env(safe-area-inset-bottom)\`, \`env(safe-area-inset-left)\`, \`env(safe-area-inset-right)\` to fixed headers, bottom navigation, and action sheets. Coordinate with native Android/iOS hosts when embedded in a WebView so insets are not double-applied.
- **Touch Targets & Spacing**: Keep interactive targets at least \`44x44px\` (project standard; WCAG 2.2 AA requires \`24x24\`, and \`44x44\` is AAA) with adequate spacing between adjacent controls; apply \`touch-action: manipulation\` to prevent 300ms/double-tap delay issues.
- **Mobile Input Ergonomics**: Set \`font-size >= 16px\` on text inputs to prevent unwanted iOS Safari auto-zoom, and use semantic \`inputMode\` (\`numeric\`, \`decimal\`, \`email\`, \`tel\`) and \`autoComplete\` attributes.
- **Scroll & Sheet Hygiene**: Prevent background body scroll when modals/bottom sheets open, use \`overscroll-behavior: contain\` on scrollable drawers, and avoid horizontal overflow at \`320px\` and \`375px\`.

## 3. Responsive Layout (Mobile to Desktop)
**Scope**: Standalone-browser screens support mobile, tablet, and desktop by default. Screens shown only in an app WebView, or that the contract limits to mobile, are exempt: record desktop as \`N/A\` with the reason. For a small fix to an existing mobile-only screen, keep the scope, check desktop for regressions, and report the gap instead of redesigning.

- **Breakpoints**: Use the project's breakpoints and approved design first. If there are none, start from mobile \`< 768px\`, tablet \`768-1023px\`, desktop \`>= 1024px\`, and add a breakpoint only where the content breaks.
- **One Mobile-First Codebase**: Start from the mobile layout and widen it with CSS media or container queries. Keep the same URL, content, and features at every width. Do not pick layouts by User-Agent, and avoid JavaScript width checks that change the first render (hydration mismatch, layout shift).
- **Fit the Container First**: Let flexible CSS (wrapping, \`auto-fit\` grids, \`clamp()\`) do the work, then container queries for components, and use media queries for page-level changes such as navigation or column count. The same card must work in a narrow side panel and a wide main area. A container query needs an ancestor with \`container-type\`, or it silently does nothing.
- **Use the Space**: Desktop is not a stretched phone screen. Give content a maximum width, keep body text near 45-75 characters per line for Latin text (about 40 or fewer for Korean), and use extra columns or a list-detail view where they help the task.
- **Adapt Components**: Choose per width where it fits, for example bottom navigation to a top or side navigation, bottom sheet to a dialog or side panel, and card list to a table or grid. Keep the same labels, order of importance, and actions.
- **Mouse & Keyboard**: Put hover styles inside \`@media (hover: hover) and (pointer: fine)\` and never make an action available only on hover or only by swipe. Every action works by keyboard with visible focus, and \`Escape\` closes dialogs. Keep \`44x44px\` targets, because wide screens can also be touch devices.
- **Resize & Rotation**: Crossing a breakpoint must not lose form input, selection, scroll context, or an open dialog. Do not mount duplicate mobile and desktop copies that both take focus, repeat IDs, or fetch data.
- **In-Between Widths & Orientation**: Layouts often break between the listed widths. Drag the window slowly from \`320px\` to \`1920px\`, and check phone and tablet in portrait and landscape.
- **Short & Wide Windows**: Check short desktop windows (about \`1280x600\`) so sticky bars and dialogs do not hide content, and very wide ones (\`1920px\`) so content stays readable.

## 4. Accessibility (WCAG 2.2 AA)
- **Reflow & Zoom**: Support responsive reflow up to **400% zoom** (and \`320px\` CSS width) without horizontal scrolling or loss of function. A desktop window at 400% zoom gets the mobile layout, so that layout must also work with mouse and keyboard.
- **Contrast & Typography**: Meet WCAG AA contrast (\`>= 4.5:1\` normal text, \`>= 3:1\` large text/UI components); verify long localized labels wrap cleanly without truncation on narrow viewports.
- **Landmarks, Labels & Focus**: Use semantic HTML (\`<main>\`, \`<nav>\`, \`<button>\`), explicit \`label\`/\`aria-label\` on icon-only buttons, logical focus order, focus trapping inside modals/drawers, and \`prefers-reduced-motion\` fallbacks for animations.
`
