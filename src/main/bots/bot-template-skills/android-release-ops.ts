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
  'references/apache-2.0.txt': `
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
`
}
