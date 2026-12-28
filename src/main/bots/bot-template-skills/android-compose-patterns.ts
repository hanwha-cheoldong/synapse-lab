import { ECC_LICENSE_FILES } from './ecc-license'
import { androidSkillNotices } from './android-skill-notices'

export const SKILL = `---
name: android-compose-patterns
description: Android Jetpack Compose patterns — Hilt ViewModel + single StateFlow, Event Sink, Type-Safe Navigation, WindowInsets/edge-to-edge, AndroidView/WebView lifecycle, recomposition, and TalkBack accessibility.
---

# Android Jetpack Compose Patterns

## State Management & Lifecycle

- Inject ViewModels with \`hiltViewModel()\` and expose a single immutable \`data class\` screen state as \`StateFlow\`.
- Always collect state lifecycle-aware in Compose with \`collectAsStateWithLifecycle()\`.
- Split every screen into a stateful route wrapper (injects ViewModel) and a stateless \`*Content(state, onEvent)\` composable for \`@Preview\` and UI tests.
- For screens with multiple user actions, use a \`sealed interface\` Event Sink (\`onEvent(event: ScreenEvent)\`) instead of passing many callback lambdas.

\`\`\`kotlin
sealed interface ItemListEvent {
    data class Search(val query: String) : ItemListEvent
    data class Delete(val itemId: String) : ItemListEvent
    data object Refresh : ItemListEvent
}
\`\`\`

## Edge-to-Edge, WindowInsets & Adaptive UI

- Call \`enableEdgeToEdge()\` before \`setContent\` in \`ComponentActivity.onCreate\`, and set \`android:windowSoftInputMode="adjustResize"\` in \`AndroidManifest.xml\` for Activities with text inputs. Never bump \`targetSdk\` on your own—follow the project's existing SDK level unless the owner approves a bump.
- Apply system insets with **one** strategy to avoid double padding:
  - Prefer \`Scaffold\` and pass \`innerPadding\` into scrollable content (\`LazyColumn(contentPadding = innerPadding)\`) so items scroll behind bars cleanly while the last item and FAB remain tappable.
  - When a screen has \`TextField\` / \`OutlinedTextField\` / \`BasicTextField\` inside a \`Scaffold\`, combine \`consumeWindowInsets(innerPadding)\` + \`imePadding()\` on the scrollable container so the soft keyboard never obscures the input or creates double bottom padding.
  - Outside a \`Scaffold\`, use \`Modifier.safeDrawingPadding()\`, \`Modifier.systemBarsPadding()\`, or \`Modifier.imePadding()\` explicitly.
- Support phones, foldables, and tablets using Material 3 adaptive layouts (\`WindowSizeClass\`, \`NavigationSuiteScaffold\`, \`ListDetailPaneScaffold\`) rather than hardcoded pixel breakpoints; avoid fixed orientation locks or letterboxing on large screens.

## Type-Safe Navigation (Navigation 2.8+ & Navigation 3)

- Follow whichever navigation library the repository already uses—never migrate major navigation versions without owner approval.
- **Navigation 2.8+ (default when already in use):** Define routes with \`@Serializable data object\` / \`@Serializable data class\`; pass navigation lambdas (\`onNavigateToDetail: (String) -> Unit\`) into screens (never pass \`NavController\` deep into child composables); use \`dialog<Route>\` / \`ModalBottomSheet\` destinations instead of imperative flags.
- **Navigation 3 (when the project uses Nav 3):** Manage an explicit saveable back stack (\`rememberNavBackStack\` with \`@Serializable\` keys), map entries via \`entryProvider\`, and use \`Scene\` / \`SceneStrategy\` (e.g., list-detail scenes) for adaptive multi-pane navigation.

## AndroidView & WebView Interop

- When hosting a \`WebView\` or legacy \`View\` via \`AndroidView\`, create and configure it in \`factory\`, keep \`update\` idempotent, and use \`onRelease\` + \`DisposableEffect\`/\`LifecycleEventEffect\` to forward \`onPause\`/\`onResume\`/\`destroy\`.
- Never hold an \`Activity\` \`LocalContext.current\` reference inside long-lived objects or ViewModels.

## Recomposition & Performance

- Provide stable \`key\`s in \`LazyColumn\` / \`LazyRow\` (\`items(list, key = { it.id })\`).
- Memoize derived computations with \`remember(key) { ... }\` and rapid scroll/input reads with \`derivedStateOf { ... }\`.
- Avoid inline object allocations or unstable mutable collections in parameters; prefer \`@Immutable\` / \`@Stable\` models and read-only lists.
- Keep side effects in \`LaunchedEffect(key)\` or ViewModel—never trigger network or DB calls directly in composition.

## Accessibility (TalkBack & WCAG 2.2)

- Provide meaningful \`contentDescription\` on non-decorative \`Image\`/\`Icon\`s (\`null\` for decorative ones). For clickable icons, describe the **action** ("Play music"), not the visual shape ("Triangle").
- Group composite rows (icon + title + subtitle) with \`Modifier.semantics(mergeDescendants = true)\` so TalkBack announces them as a single item, mark section titles with \`Modifier.semantics { heading() }\`, and set \`stateDescription\` for custom toggle/selection states.
- Keep logical focus traversal order (top-start to bottom-end), minimum interactive touch targets of \`48.dp x 48.dp\`, and text contrast >= 4.5:1 (>= 3:1 for large text/UI).
- Security exception: on secure PIN/password keypads, harden accessibility (\`importantForAccessibility\`) per security policy so sensitive digits are not read aloud.
`

export const SKILL_FILES = {
  ...ECC_LICENSE_FILES,
  ...androidSkillNotices('android-compose-patterns')
}
