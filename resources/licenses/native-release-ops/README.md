# Native release & operations skill attribution

The built-in `android-dev` (`android-release-ops`) and `ios-dev` (`ios-release-ops`) template skills
adapt concepts and checklists from the repositories listed below. Nothing reads these repositories
at runtime; installed bots read only their own installed skill files.

## Android (`android-release-ops`)

| Source | Fixed commit | License | Adapted concepts |
|---|---|---|---|
| [android/skills](https://github.com/android/skills) | `8e780adf` | Apache-2.0 | `play-policy-insights`, `r8-analyzer` checklist concepts |
| [tamtom/gplay-cli-skills](https://github.com/tamtom/gplay-cli-skills) | `10301b24` | MIT | `gplay-submission-checks`, `gplay-rollout-management` workflow concepts |

Modifications and exclusions:
- Only checklists, sequencing, and reporting formats were rewritten in concise form.
- No `gplay` CLI commands, Python scripts, or store data collectors are included.
- The `1-2%` crash-rate threshold and "promote previous version" rollback guidance from
  `gplay-rollout-management` are intentionally excluded; installed versions cannot be downgraded via
  the store, so bots report halt -> patched higher-`versionCode` release and mark missing baselines
  as `TBD`.
- Installed Android bots receive their OS-only notice in
  `android-release-ops/references/third-party-notices.md` and the full Apache-2.0 license text in
  `android-release-ops/references/apache-2.0.txt`.
- Upstream `android/skills` at commit `8e780adf` has `LICENSE.txt` and no `NOTICE` file.

## iOS (`ios-release-ops`)

| Source | Fixed commit | License | Adapted concepts |
|---|---|---|---|
| [rorkai/app-store-connect-cli-skills](https://github.com/rorkai/app-store-connect-cli-skills) | `6b09259f` | MIT | `asc-release-flow`, `asc-submission-health` workflow concepts |
| [safaiyeh/app-store-review-skill](https://github.com/safaiyeh/app-store-review-skill) | `7197cff0` | MIT | `app-store-review` pre-submission check categories |

Modifications and exclusions:
- Only checklists, sequencing, and reporting formats were rewritten in concise form. The full upstream
  review guideline dump (~147 KB) is not copied.
- No `asc` CLI commands, Python scripts, or store data collectors are included.
- Installed iOS bots receive their OS-only notice in
  `ios-release-ops/references/third-party-notices.md`.

## Licenses

- MIT License text: see `LICENSE-MIT` in this directory.
- Apache License 2.0 text: see `LICENSE-APACHE-2.0` in this directory.
