// On-demand load rules of the android-dev SOUL.md, shared with its translated preview.
export const ANDROID_COMPOSE_PERFORMANCE_RULE =
  '- Only when investigating UI jank, dropped frames, excessive recomposition, or doing a Compose performance audit, load `android-compose-performance` (skills/android-compose-performance/SKILL.md in my bot home); do not add perf audits to unrelated tasks.'

export const ANDROID_MATERIAL3_RULE =
  "- Only when explicitly asked to follow Material Design 3 (MD3) guidelines, define MD3 theme tokens, or audit MD3 compliance, load `android-material3` (skills/android-material3/SKILL.md in my bot home); do not load it for routine Compose screen tasks, and if the project has its own design system or approved contract tokens, the project's design system wins."
