import { androidSkillNotices } from './android-skill-notices'

export const SKILL = `---
name: android-compose-performance
description: Jetpack Compose performance audit and optimization workflow — Measure → Diagnose → Fix → Verify, Compose Compiler reports, stability, deferred state reads, lazy layouts, Baseline Profiles, and R8. Load when diagnosing jank, sluggish scrolling, excessive recomposition, or doing a Compose performance audit.
---

# Jetpack Compose Performance Audit & Optimization

Use this skill only when investigating UI jank, dropped frames, excessive recomposition, slow startup, or conducting a Compose performance audit. Do not run full perf audits on routine feature tasks unless requested.

*Adapted from Google \`android/skills\` (\`jetpack-compose-performance\`, Apache-2.0) and \`skydoves/compose-performance-skills\` (\`auditing-compose-performance\`, Apache-2.0).*

## 1. Foundational Prerequisites (Check First)

Before micro-optimizing any \`@Composable\`:
1. **Release build only:** Never profile or benchmark debuggable builds; ART debug verification hides real bottlenecks and exaggerates recomposition cost.
2. **R8 enabled:** Verify \`isMinifyEnabled = true\` (and shrinkResources) on release/benchmark variants.
3. **Baseline Profiles:** Ensure critical user journeys (cold start, primary scrolling feeds) have Baseline Profiles when startup or first-scroll jank is reported.

## 2. Four-Phase Audit Workflow (Measure → Diagnose → Fix → Verify)

1. **Measure:** Capture baseline metrics on a release/profileable build (Macrobenchmark frame timing \`P50\`/\`P95\`/\`P99\`, startup time, or \`adb shell dumpsys gfxinfo <pkg> framestats\`).
2. **Diagnose:** Turn symptoms into named causes using:
   - Compose Compiler Metrics/Reports (\`composeCompiler { reportsDestination = ... }\`) to find unstable parameters and unskippable composables.
   - Layout Inspector recomposition counts or runtime tracing (\`androidx.tracing\`).
3. **Fix:** Apply one minimal, targeted fix at a time; never refactor unrelated screens during a perf fix.
4. **Verify:** Re-run the exact same measurement and \`android-verification-loop\` to confirm improvement without regressions.

## 3. High-Impact Checklist

### State, Snapshots & Stability
- **Defer state reads to layout/draw:** Read frequently changing scroll/animation state inside lambda modifiers (\`Modifier.offset { IntOffset(...) }\`, \`Modifier.graphicsLayer { ... }\`, \`drawBehind { ... }\`) instead of reading in composition.
- **Derived state:** Wrap high-frequency state transformations (e.g., \`listState.firstVisibleItemIndex > 0\`) in \`remember { derivedStateOf { ... } }\` so composables recompose only when the derived boolean/value actually changes.
- **Stabilize parameters:** Prefer immutable \`data class\`es, \`kotlinx.collections.immutable\` (or Compose stability configuration file for external module types), and \`@Immutable\`/\`@Stable\` only when the contract genuinely holds. Never annotate mutable types as \`@Immutable\`.
- **CompositionLocal:** Avoid putting rapidly changing state in \`CompositionLocal\` at the root; pass state or lambdas narrowly.

### Lazy Layouts & Lists
- Always provide stable, unique \`key\`s and \`contentType\` when a \`LazyColumn\`/\`LazyRow\` has heterogeneous item types.
- Never nest vertically scrollable \`LazyColumn\` inside another vertically scrollable container without bounded constraints.
- Avoid heavy object allocation, date formatting, or image decoding inside \`items { ... }\` composition; precompute in ViewModel/domain or remember by item key.

### Modifiers, Effects & Graphics
- Avoid allocating new lambdas/objects in hot paths when avoidable; for custom stateful modifiers prefer \`Modifier.Node\` over \`composed { ... }\`.
- Keep \`LaunchedEffect\`/\`DisposableEffect\` keys narrow and move heavy work off \`Dispatchers.Main\`.
- Prefer \`graphicsLayer\` over triggering relayout for scale/alpha/translation animations.

## 4. Audit Report Format

When reporting a performance audit, include:
- **Environment:** Device/emulator, build variant (\`release\`/\`benchmark\`), R8 & Baseline Profile status.
- **Baseline vs. After:** Frame time / recomposition count numbers (or \`SKIPPED\` with reason if no real device).
- **Root Causes & Minimal Fixes:** File/symbol, cause category, and change summary.
`

export const SKILL_FILES = androidSkillNotices('android-compose-performance')
