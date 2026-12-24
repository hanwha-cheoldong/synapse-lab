# ECC attribution

The mobile web bot template skills (`src/main/bots/bot-template-skills/mobile-web-*.ts`) and some
Android and iOS template skills are adapted from [ECC](https://github.com/affaan-m/ECC)
(MIT License, Copyright (c) 2026 Affaan Mustafa); see `LICENSE-MIT`.

- Reference version: 2.2.3 (commit `4adeee67`). Compare by hand when updating; nothing reads ECC at
  runtime, and bots read only their own installed skills.
- `mobile-web-deploy-ops` references ECC commit `2cf567c0` (`production-audit`, `deployment-patterns`,
  `canary-watch`; unchanged since `4adeee67`). Only adapted concepts are included; scoring, hooks,
  webhooks, `~/.claude` logs, self-loops, and Kubernetes/DB/server-infra sections are excluded.
- `references/react-performance.md` also draws on Vercel Labs `react-best-practices` 1.0.0
  (MIT License, Copyright (c) Vercel Engineering), as adapted in ECC `react-performance`.
- Installed mobile web bots receive the notice in `mobile-web-patterns/references/third-party-notices.md`.

## iOS skills

In the built-in `ios-dev` bot template, the skills are Orca's own text except for passages like these:

| Orca skill | ECC source |
|---|---|
| `swift-concurrency-actors` | `skills/swift-actor-persistence`, `rules/swift/coding-style.md` |
| `ios-swiftui-patterns`, `ios-clean-architecture` | `skills/swiftui-patterns` |
| `ios-planner` | `agents/planner.md` |
| `swift-code-review` | review report format shared by ECC's reviewer agents |
| `xcode-build-resolver`, `ios-verification-loop` | `agents/swift-build-resolver.md` |
| `swift-tdd-testing` | `rules/swift/testing.md` |

These skills carry the notice in their own `references/ecc-license.md`.

## Synapse Lab skills

In the built-in `synapse-lab-dev` bot template, the skills are Orca's own text except for passages like these.
ECC's test-first and coverage-target rules are not included.

| Orca skill | ECC source |
|---|---|
| `electron-planner` | `agents/planner.md` |
| `electron-security` | `agents/security-reviewer.md` |
| `electron-react-ui` | `rules/react/hooks.md`, `rules/react/patterns.md`, `agents/react-reviewer.md` |
| `electron-build-resolver` | `agents/build-error-resolver.md`, `agents/react-build-resolver.md` |
| `electron-code-review` | `agents/code-reviewer.md`, `agents/react-reviewer.md`, `agents/typescript-reviewer.md` |
| `electron-verification-loop` | `skills/verification-loop` |

These skills carry the notice in their own `references/ecc-license.md`.

## Server skills

In the built-in `server-dev` bot template, the skills are Synapse Lab's own text except for
passages adapted from ECC 2.2.3 (commit `4adeee67`):

| Synapse Lab skill | ECC source |
| --- | --- |
| `server-spring-patterns` | `skills/springboot-patterns`, `skills/api-design` |
| `server-db-jpa` | `skills/jpa-patterns`, `skills/database-migrations` |
| `server-tdd-testing` | `skills/springboot-tdd`, `rules/kotlin/testing.md` |
| `server-code-review-security` | `skills/springboot-security`, `agents/security-reviewer.md` |
| `server-build-resolver` | `agents/kotlin-build-resolver.md`, `agents/build-error-resolver.md` |
| `server-deploy-infra` | `skills/docker-patterns`, `skills/deployment-patterns` |
| `server-ops-monitoring` | `skills/canary-watch`, `skills/production-audit` |
| `server-verification-loop` | `skills/springboot-verification` |

These skills carry the notice in their own `references/ecc-license.md`.
