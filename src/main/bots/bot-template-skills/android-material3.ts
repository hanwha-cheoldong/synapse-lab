import { androidSkillNotices } from './android-skill-notices'

export const SKILL = `---
name: android-material3
description: Material Design 3 (MD3) guidelines, theme tokens, and compliance audit for Jetpack Compose. Load only when explicitly asked to follow MD3 guidelines, define MD3 theme tokens, or audit MD3 compliance — do not load for routine Compose screen tasks; project design systems always take precedence.
---

# Material Design 3 (Jetpack Compose)

Use this skill only when explicitly asked to follow Material Design 3 (MD3) guidelines, define MD3 theme tokens, or audit existing screens for MD3 compliance — do not use it for routine Compose screen tasks.

**Priority Rule:** If the project has its own \`design-system\` module, approved Figma/capability contract, or client brand tokens, **the project's design system wins**. Use this skill only to fill gaps or when MD3 is the target system.

*Adapted from \`hamen/material-3-skill\` (MIT).*

## 1. Design Token Rules (No Hardcoded Values)

- **Color (\`MaterialTheme.colorScheme\`):** Always use semantic roles (\`primary\`, \`onPrimary\`, \`primaryContainer\`, \`surface\`, \`surfaceContainerLow..Highest\`, \`onSurface\`, \`onSurfaceVariant\`, \`outline\`, \`outlineVariant\`, \`error\`) instead of raw hex literals. Use tonal surface elevation roles (\`surfaceContainer*\`) rather than legacy overlay alpha hacks.
- **Typography (\`MaterialTheme.typography\`):** Map text strictly to the 15 MD3 type roles (\`display*\`, \`headline*\`, \`title*\`, \`body*\`, \`label*\`) rather than ad-hoc \`sp\` sizes; keep \`sp\` scaling intact for user font-size accessibility.
- **Shape (\`MaterialTheme.shapes\`):** Use \`extraSmall\` (4dp), \`small\` (8dp), \`medium\` (12dp), \`large\` (16dp), \`extraLarge\` (28dp), or \`CircleShape\` consistently across cards, sheets, dialogs, and buttons.
- **Spacing:** Follow an 8dp grid (4dp half-step for tight icon/label gaps) with consistent screen horizontal margins (16dp compact, 24dp medium/expanded).

## 2. Dynamic Color & Light/Dark Theme

- On Android 12+ (\`Build.VERSION_CODES.S\`), support \`dynamicLightColorScheme\` / \`dynamicDarkColorScheme\` only when the product spec permits dynamic theming; brand-locked apps (e.g., finance/enterprise) should default to fixed brand \`ColorScheme\`s.
- Always provide both light and dark \`ColorScheme\`s (or document why dark mode is explicitly out of scope) and verify contrast >= 4.5:1 for normal text and >= 3:1 for large text/UI controls in both themes.

## 3. Component Selection & Hierarchy

- **Buttons (one primary CTA per screen/section):**
  - High emphasis: \`Button\` (Filled)
  - Medium emphasis: \`FilledTonalButton\` / \`OutlinedButton\`
  - Low emphasis: \`TextButton\`
  - Primary screen creation/action: \`FloatingActionButton\` / \`ExtendedFloatingActionButton\`
- **Navigation by WindowSizeClass:**
  - Compact: \`NavigationBar\` (3–5 destinations)
  - Medium: \`NavigationRail\`
  - Expanded: \`PermanentNavigationDrawer\` / \`NavigationRail\`
  - Prefer \`NavigationSuiteScaffold\` when supporting multiple form factors.
- **Containers & Surfaces:** Use \`Card\` / \`ElevatedCard\` / \`OutlinedCard\` without nesting cards inside cards; use \`ModalBottomSheet\` for contextual actions and \`AlertDialog\` only for high-stakes confirmations.

## 4. MD3 Compliance Audit Checklist

When auditing an existing Compose screen against MD3:
- [ ] Hardcoded \`Color(0xFF...)\` or \`TextStyle(fontSize = ...)\` bypassing \`MaterialTheme\`?
- [ ] Multiple high-emphasis Filled \`Button\`s competing in the same viewport?
- [ ] Touch targets smaller than \`48.dp x 48.dp\`?
- [ ] Missing dark-theme contrast check or broken \`onSurface\`/\`onPrimary\` pairing?
- [ ] Fixed bottom navigation bar stretched across tablet/foldable without adaptive rail?
- [ ] If the screen uses a custom project design system not adopting MD3, report MD3 deviations as **suggestions**, not defects.
`

export const SKILL_FILES = androidSkillNotices('android-material3')
