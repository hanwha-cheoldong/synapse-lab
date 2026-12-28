# Android development skill attribution

The built-in `android-dev` template skills below adapt concepts from public repositories. Nothing
reads these repositories at runtime; each installed skill carries the same notice in
`references/third-party-notices.md` (plus `references/apache-2.0.txt` for Apache-2.0 sources).

| Skill | Source | Fixed commit | License | Adapted |
|---|---|---|---|---|
| `android-compose-patterns` | [android/skills](https://github.com/android/skills) | `c3391a1fd074` | Apache-2.0 | `system/edge-to-edge`, `jetpack-compose/adaptive`, `navigation/navigation-3` |
| `android-compose-patterns` | [new-silvermoon/awesome-android-agent-skills](https://github.com/new-silvermoon/awesome-android-agent-skills) | `82900eacc8db` | Apache-2.0 | `android-accessibility` |
| `kotlin-tdd-testing` | [android/skills](https://github.com/android/skills) | `c3391a1fd074` | Apache-2.0 | `testing/testing-setup` |
| `kotlin-tdd-testing` | [skydoves/android-testing-skills](https://github.com/skydoves/android-testing-skills) | `8665ed59643c` | Apache-2.0, Copyright 2026 Jaewoong Eum | Compose test structure, semantics, Hilt, test clock |
| `android-clean-architecture` | [new-silvermoon/awesome-android-agent-skills](https://github.com/new-silvermoon/awesome-android-agent-skills) | `82900eacc8db` | Apache-2.0 | `android-data-layer`, `android-retrofit` |
| `android-compose-performance` | [android/skills](https://github.com/android/skills) | `c3391a1fd074` | Apache-2.0 | `jetpack-compose/jetpack-compose-performance` |
| `android-compose-performance` | [skydoves/compose-performance-skills](https://github.com/skydoves/compose-performance-skills) | `1b32f81724c0` | Apache-2.0, Copyright 2026 Jaewoong Eum | `audit/auditing-compose-performance` |
| `android-material3` | [hamen/material-3-skill](https://github.com/hamen/material-3-skill) | `14385f2bf380` | MIT, Copyright (c) 2026 CWTI Ltd | `skills/material-3` |

Modifications: rewritten and condensed into short rules; no upstream files or scripts are copied.
The `targetSdk` 35 instruction in `edge-to-edge` is removed. None of the five repositories has a
`NOTICE` file at the fixed commit. License texts are in `LICENSE-APACHE-2.0` and `LICENSE-MIT`.

The first three skills also keep their ECC (MIT) notice in `references/ecc-license.md`.
