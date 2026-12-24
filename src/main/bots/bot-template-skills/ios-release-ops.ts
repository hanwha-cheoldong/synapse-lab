export const SKILL = `---
name: ios-release-ops
description: Use only when asked about App Store release readiness, version/build number or signing checks, TestFlight or 7-day phased release plans, release notes, crash/hang triage, or pause-and-patch recovery. Not needed for ordinary feature work or UI edits.
---

# iOS Release & Operations (Phase 1: Read-Only Planning & Triage)

Use this skill only for release readiness, TestFlight, phased release planning, release notes, crash/hang investigation, or pause-and-patch recovery. Everything needed is installed here; no external CLI or upstream repository is required.

- \`references/pre-release-checklist.md\` — version/build numbers, certificates/profiles, App Store Review checks, Privacy Manifest, usage descriptions, and TestFlight / 7-day phased release plans.
- \`references/post-release-and-recovery.md\` — release notes, crash/hang triage (facts vs hypotheses, PII hygiene), pause-and-patch recovery, and official doc verification dates.
- \`references/third-party-notices.md\` — MIT attribution for adapted iOS release concepts.

## Approval Gate
Without explicit one-time owner approval (routed through the planning bot), never run or trigger:
- App Store or TestFlight uploads, or App Review submissions
- Releases, phased release pauses/resumes, or manual release percentage changes
- App Store listing changes, or certificate, provisioning profile, or signing key creation, rotation, or revocation
- Merges or workflows that trigger a release

Before approval, report only the **plan**, **expected impact**, and **pause/patch recovery steps**. Silence is not approval, and approval covers that single action only. Do not request, print, or store signing keys, certificates, passwords, or store API keys.

## Existing Skills to Reuse (Do Not Duplicate)
- Build, lint, unit tests, security diff scan, and Simulator checks: \`ios-verification-loop\`
- Deployment target, entitlements, and signing secret guardrails: \`xcode-build-resolver\`
- Code safety, Swift/ObjC hygiene, and signing file checks: \`swift-code-review\`
- Keychain, App Attest, WKWebView, and runtime permission usage: \`ios-security-webview\`

## Report Format
Do **not** use a 0-100 score. Group findings into:
\`\`\`text
iOS Release/Ops Report: READY / BLOCKED / UNVERIFIED
- Blocking Issues: (evidence, file:line, guideline/technical reason, suggested fix)
- Warnings: (non-blocking risks and mitigations)
- Unverified (SKIPPED): (each check not run and its exact reason; never mark PASS)
- Guideline Check Date: (YYYY-MM-DD with official doc URL, or SKIPPED if not checked)
- Approval Needed: None / (exact action, impact, pause/patch recovery via planning bot)
\`\`\`

## Out of Scope
Do not include store CLI execution, Python scripts, store data collectors, or automated upload/submission steps. Do not cite an arbitrary crash-rate threshold; mark missing thresholds as \`TBD\`.
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/pre-release-checklist.md': `# iOS Pre-Release Checklist, TestFlight & Phased Release Plan

Check the repository's actual Xcode project, \`Info.plist\`, \`*.entitlements\`, and \`PrivacyInfo.xcprivacy\` first. App Review guidelines and required SDK versions change over time; record the official documentation URL and check date, or mark \`SKIPPED\` if you cannot verify them.

## 1. Version, Build Number & Signing Checks
- **\`CFBundleShortVersionString\` (version)** and **\`CFBundleVersion\` (build number)**: Confirm the build number strictly increases for each uploaded build within the version train (and matches release notes). Flag unchanged or reused build numbers as **Blocking**.
- **Certificates & provisioning profiles**: Confirm signing uses managed/CI secrets (never committed \`.p12\`, \`.mobileprovision\`, \`AuthKey_*.p8\`, or \`ExportOptions.plist\` secrets). Reuse \`xcode-build-resolver\` for deployment target and entitlement diffs.
- **dSYM generation**: Confirm debug symbols are generated for crash symbolication.

## 2. App Store Review, Usage Descriptions & Privacy Manifest
- **Permission usage descriptions**: Inspect \`Info.plist\` for every permission API used in the codebase (e.g., \`NSCameraUsageDescription\`, \`NSPhotoLibraryUsageDescription\`, \`NSLocationWhenInUseUsageDescription\`, \`NSFaceIDUsageDescription\`, \`NSUserTrackingUsageDescription\`). Missing, empty, or generic usage descriptions are **Blocking** issues — report exact \`file:line\` and affected API.
- **Privacy Manifest (\`PrivacyInfo.xcprivacy\`)**: Confirm the manifest exists and covers required-reason APIs (e.g., UserDefaults, file timestamp, disk space, system boot time, active keyboard), tracking domains, and collected data types matching App Store privacy declarations. Missing \`PrivacyInfo.xcprivacy\` or undeclared required-reason APIs are **Blocking** issues — report exact \`file:line\` and API category.
- **App Review check categories**: Verify metadata accuracy, account deletion support (if account creation exists), Sign in with Apple parity (if third-party social login exists), ATT prompt alignment, and no hidden/placeholder features. Check current guidelines against official Apple documentation and record check date (or \`SKIPPED\`).
- **Never guarantee review approval**: Passing this checklist does not mean "App Store review pass guaranteed."

## 3. TestFlight Deployment Plan
Include exact group progression, tester scope, exit criteria, and approval gate before any upload:
1. **Internal testing**: App Store Connect team members for fast smoke checks (install, login, core flow, WKWebView/Universal Links, crash-free start).
2. **External testing**: Beta App Review consideration, broader device/OS coverage, and upgrade checks from the previous store version.

## 4. 7-Day Phased Release Plan
Plan for App Store automatic updates (do not pause/resume/modify without one-time owner approval):
- Standard **7-day phased release** schedule for users with automatic updates enabled: **Day 1: 1%, Day 2: 2%, Day 3: 5%, Day 4: 10%, Day 5: 20%, Day 6: 50%, Day 7: 100%** (can be paused for up to **30 days total**).
- **Observation items**: Crash rate, hang/freeze rate, startup failures, login/payment/core-flow failures, WKWebView errors, and user reviews.
- **Pause criteria**: Use the app's previous-version baseline and owner-defined thresholds. If neither is provided, **do not invent a threshold** — mark it \`TBD\` and ask through the planning bot before deciding to continue or pause.
`,
  'references/post-release-and-recovery.md': `# iOS Release Notes, Crash/Hang Triage & Pause-and-Patch Recovery

## 1. Release Notes Draft (Korean & English)
Draft concise, user-facing release notes strictly from the actual diff/PRs in this release:
- Separate **What's New**, **Fixes**, and **Known Issues** (if any).
- Provide both **Korean** and **English** drafts within App Store "What's New" character limits.
- Exclude internal-only refactors, secret names, debug flags, and unverified claims.

## 2. Post-Release Crash / Hang Triage
Work strictly from the crash logs, hang diagnostics, and stack traces provided by the user:
1. **Privacy first**: Never copy user emails, phone numbers, tokens, device IDs, or personal identifiers from crash/hang payloads into reports or memory; redact them immediately.
2. **Facts vs. Hypotheses**:
   - **Verified Facts**: Exact exception/termination reason (e.g., \`EXC_BAD_ACCESS\`, watchdog/hang), affected version/build/iOS version/device, crashed thread, stack frames, timestamps (with timezone), and count/share present in the supplied data.
   - **Hypotheses (Estimated Causes)**: Clearly separated from facts, citing supporting and contradicting evidence.
3. **Code mapping**: Locate suspected files/lines in the codebase (noting missing symbolication if dSYM is unavailable — mark symbolication \`SKIPPED\`).
4. **Fix & verification plan**: Minimal code fix, regression test, and \`ios-verification-loop\` steps.

## 3. Phased Release Pause & Patch Recovery (No Store Rollback)
The App Store **cannot downgrade** users who already installed a released version back to an earlier version. **Never advise "rolling back" to an older version.**

When a severe regression is confirmed:
1. **Pause the phased release** (requires one-time owner approval via the planning bot): Phased release covers automatic updates over 7 days (\`1% -> 2% -> 5% -> 10% -> 20% -> 50% -> 100%\`) and can be paused for up to **30 days total**. Pausing stops further automatic rollout, **but users who already updated stay on that version.**
   - Official ref: Apple App Store Connect phased release (\`https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases/\`).
2. **Mitigate immediately if possible**: Check whether a server config or feature flag can safely disable the broken path for users already on the affected version.
3. **Prepare a patched forward release**: Fix the root cause, increment the version/build number above the affected release, verify with \`ios-verification-loop\`, and request owner approval for submission/release.
4. **Decision without baseline**: If asked whether to continue or pause a phased release without a previous-version baseline or owner threshold, **do not guess or invent a percentage**; report \`TBD\` and list what metrics are needed from the owner via the planning bot.
`,
  'references/third-party-notices.md': `# Third-Party Notices (iOS Release & Operations)

The \`ios-release-ops\` skill adapts concepts and checklists from the sources below. Everything needed is installed here; the upstream repositories are not required at runtime.

## rorkai/app-store-connect-cli-skills (commit 6b09259f)
- Source: https://github.com/rorkai/app-store-connect-cli-skills
- License: MIT License
- Copyright (c) 2026 Rudrank Riyam
- Adapted concepts: \`asc-release-flow\`, \`asc-submission-health\`
- Modifications: Only concise checklist and workflow concepts were rewritten. No \`asc\` CLI commands, Python scripts, or store data collectors are included.

## safaiyeh/app-store-review-skill (commit 7197cff0)
- Source: https://github.com/safaiyeh/app-store-review-skill
- License: MIT License
- Copyright (c) 2026 safaiyeh
- Adapted concepts: \`app-store-review\` pre-submission review categories
- Modifications: Only check categories were rewritten. The full upstream review guideline dump is not copied.

MIT License

Copyright (c) 2026 Rudrank Riyam
Copyright (c) 2026 safaiyeh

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
`
}
