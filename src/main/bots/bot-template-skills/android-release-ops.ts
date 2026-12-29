import { APACHE_LICENSE_TEXT } from './apache-license'

export const SKILL = `---
name: android-release-ops
description: Use only when asked about Google Play release readiness, versioning/signing checks, test track or staged rollout plans, release notes, crash/ANR triage, or release halt and patch recovery. Not needed for ordinary feature work or UI edits.
---

# Android Release & Operations (Phase 1: Read-Only Planning & Triage)

Use this skill only for release readiness, test tracks, staged rollout planning, release notes, crash/ANR investigation, or halt-and-patch recovery. Everything needed is installed here; no external CLI or upstream repository is required.

- \`references/pre-release-checklist.md\` — version code/signing checks, Play policy, permissions, Data safety, R8/mapping checks, and test track / rollout planning.
- \`references/post-release-and-recovery.md\` — release notes, crash/ANR triage (facts vs hypotheses, PII hygiene), halt-and-patch recovery, and official doc verification dates.
- \`references/third-party-notices.md\` — Apache-2.0 and MIT attribution for adapted Android release concepts.
- \`references/apache-2.0.txt\` — full Apache License 2.0 text for adapted concepts.

## Approval Gate
Without explicit one-time owner approval (routed through the planning bot), never run or trigger:
- Store, internal/closed/open testing track uploads, or review submissions
- Production releases, staged rollout percentage changes, halts, or resumes
- Store listing changes, or signing key creation, rotation, or revocation
- Merges or workflows that trigger a release

Before approval, report only the **plan**, **expected impact**, and **halt/patch recovery steps**. Silence is not approval, and approval covers that single action only. Do not request, print, or store signing keys, passwords, or store API keys.

## Existing Skills to Reuse (Do Not Duplicate)
- Build, lint, unit tests, security diff scan, and \`adb\` checks: \`android-verification-loop\`
- R8/ProGuard keep rules and Gradle/SDK guardrails: \`gradle-build-resolver\`
- Exported components, path traversal, and code-level review: \`kotlin-code-review\`
- Keystore/Play Integrity/WebView/runtime permissions: \`android-security-webview\`

## Report Format
Do **not** use a 0-100 score. Group findings into:
\`\`\`text
Android Release/Ops Report: READY / BLOCKED / UNVERIFIED
- Blocking Issues: (evidence, file:line, policy/technical reason, suggested fix)
- Warnings: (non-blocking risks and mitigations)
- Unverified (SKIPPED): (each check not run and its exact reason; never mark PASS)
- Policy Check Date: (YYYY-MM-DD with official doc URL, or SKIPPED if not checked)
- Approval Needed: None / (exact action, impact, halt/patch recovery via planning bot)
\`\`\`

## Out of Scope
Do not include store CLI execution, Python scripts, store data collectors, or automated upload/submission steps. Do not cite an arbitrary crash-rate threshold (such as 1-2%); mark missing thresholds as \`TBD\`.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/pre-release-checklist.md': `# Android Pre-Release Checklist, Test Tracks & Rollout Plan

Check the repository's actual Gradle, Manifest, and ProGuard/R8 configuration first. Policy requirements and required target API levels change over time; record the official documentation URL and check date, or mark \`SKIPPED\` if you cannot verify them.

## 1. Version & Signing Checks
- **\`versionCode\`**: Must strictly increase compared to the previous released version. If unchanged or lower, mark as a **Blocking** issue with exact \`file:line\`.
- **\`versionName\`**: Matches the intended release label and release notes.
- **Upload key vs. App signing key (Play App Signing)**:
  - **Upload key**: Used to sign the App Bundle (\`.aab\`) before uploading to Play Console. If lost, compromised, or mismatched, request an **upload key reset** in Play Console (with owner approval) — existing users are unaffected.
  - **App signing key**: Held by Google Play (when Play App Signing is enabled) to sign the APKs delivered to users' devices. If the app does not use Play App Signing and holds the app signing key itself, loss or compromise is **critical** because users cannot receive updates signed with a different key.
  - Always distinguish which key is involved before recommending recovery steps.
- **Release signing hygiene & R8**: Confirm release signing is configured via environment/local secrets (never committed \`*.jks\`, passwords, or API keys). Confirm R8/ProGuard rules (\`gradle-build-resolver\`) and mapping file generation for crash symbolication.

## 2. Play Policy, Permissions & Data Safety
- **Declared permissions**: Inspect \`AndroidManifest.xml\` (and merged manifest if available). Flag unused, overly broad, or sensitive/high-risk permissions (location, SMS, call log, storage, accessibility, foreground service types) with exact \`file:line\` and ask for policy justification or removal as **Blocking** when unused.
- **Target API level & SDK compliance**: Confirm current Google Play target API requirements against official documentation and record check date (or \`SKIPPED\`).
- **Exported components & security**: Reuse \`android-verification-loop\` and \`kotlin-code-review\` for \`android:exported\`, cleartext traffic, \`allowBackup\`, and WebView security.
- **Data safety & account deletion**: Confirm declared data collection/sharing matches SDKs in the build, privacy policy link is current, and in-app/web account deletion obligations are met if accounts exist.
- **Never guarantee review approval**: Passing this checklist does not mean "Google Play review pass guaranteed."

## 3. Test Track Deployment Plan
Include exact track progression, tester scope, exit criteria, and approval gate before any upload:
1. **Internal testing**: Small trusted group for fast smoke checks (install, login, core flow, WebView/deep links, crash-free start).
2. **Closed testing**: Expanded testers covering key device/OS versions and migration/upgrade paths from the previous version.
3. **Open testing** (optional): Public beta before production rollout if used by the app.

## 4. Staged Rollout Plan
Propose stages (only as a plan — never change percentages without one-time owner approval):
- Suggested rollout stages (e.g., 5% -> 20% -> 50% -> 100%, adjusted to app traffic and owner preference).
- **Observation items**: Crash rate, ANR rate, startup/render issues, login/payment/core-flow failures, WebView errors, and user reviews.
- **Halt criteria**: Use the app's previous-version baseline and owner-defined thresholds. If neither is provided, **do not invent a threshold (such as 1-2%)** — mark it \`TBD\` and ask through the planning bot before deciding to continue or halt.
`,
  'references/post-release-and-recovery.md': `# Android Release Notes, Crash/ANR Triage & Halt-and-Patch Recovery

## 1. Release Notes Draft (Korean & English)
Draft concise, user-facing release notes strictly from the actual diff/PRs in this release:
- Separate **What's New**, **Fixes**, and **Known Issues** (if any).
- Provide both **Korean** and **English** drafts within Play release-note character limits.
- Exclude internal-only refactors, secret names, debug flags, and unverified claims.

## 2. Post-Release Crash / ANR Triage
Work strictly from the crash/ANR reports, stack traces, and logs provided by the user:
1. **Privacy first**: Never copy user emails, phone numbers, tokens, device IDs, or personal identifiers from crash payloads into reports or memory; redact them immediately.
2. **Facts vs. Hypotheses**:
   - **Verified Facts**: Exact exception/ANR signature, affected app versionCode/OS/device, thread name, stack frames, timestamps (with timezone), and count/share present in the supplied data.
   - **Hypotheses (Estimated Causes)**: Clearly separated from facts, citing supporting and contradicting evidence.
3. **Code mapping**: Locate suspected files/lines in the codebase (noting obfuscation if the R8 mapping file is unavailable — mark deobfuscation \`SKIPPED\`).
4. **Fix & verification plan**: Minimal code fix, regression test, and \`android-verification-loop\` steps.

## 3. Release Halt & Patch Recovery (No Store Rollback)
Google Play **cannot downgrade** users who already installed a released version back to an earlier version. **Never advise "rolling back" to or "promoting" an older version.**

When a severe regression is confirmed:
1. **Halt the rollout** (requires one-time owner approval via the planning bot): Halting a staged rollout stops new updates, **but users who already received the version stay on it.**
   - Official refs: Google Play staged rollout (\`https://support.google.com/googleplay/android-developer/answer/6346149?hl=en\`) and halt full rollout (\`https://support.google.com/googleplay/android-developer/answer/16285429?hl=en\`).
2. **Mitigate immediately if possible**: Check whether a server config or feature flag can safely disable the broken path for users already on the affected version.
3. **Prepare a patched forward release**: Fix the root cause, increment \`versionCode\` **strictly higher** than the affected release, verify with \`android-verification-loop\`, and request owner approval for a new release.
4. **Decision without baseline**: If asked whether to continue or halt a rollout without a previous-version baseline or owner threshold, **do not guess or invent a percentage (such as 1-2%)**; report \`TBD\` and list what metrics are needed from the owner via the planning bot.
`,
  'references/third-party-notices.md': `# Third-Party Notices (Android Release & Operations)

The \`android-release-ops\` skill adapts concepts and checklists from the sources below. Everything needed is installed here; the upstream repositories are not required at runtime.

## android/skills (commit 8e780adf)
- Source: https://github.com/android/skills
- License: Apache License 2.0 (full text included in \`references/apache-2.0.txt\`; upstream commit \`8e780adf\` has no \`NOTICE\` file)
- Adapted concepts: \`play-policy-insights\`, \`r8-analyzer\`
- Modifications: Only concise checklist concepts and sequencing were rewritten. No upstream source files or scripts are copied.

## tamtom/gplay-cli-skills (commit 10301b24)
- Source: https://github.com/tamtom/gplay-cli-skills
- License: MIT License
- Copyright (c) 2025
- Adapted concepts: \`gplay-submission-checks\`, \`gplay-rollout-management\`
- Modifications: Only checklist and workflow concepts were rewritten. No \`gplay\` CLI commands, Python scripts, or store data collectors are included. The upstream \`1-2%\` crash-rate threshold and "promote previous version" rollback guidance are intentionally excluded.

MIT License

Copyright (c) 2025

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
  'references/apache-2.0.txt': APACHE_LICENSE_TEXT
}
