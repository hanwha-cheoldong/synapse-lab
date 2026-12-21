# CI runners

Default to free GitHub-hosted standard runners: the repository is public and the
Enterprise plan allows 1,000 concurrent jobs (50 macOS). Use Blacksmith only for:

- macOS packaging: adhoc, hourly, daily and `release-mac-build.yml`. Hosted
  `macos-15` cannot boot the packaged x64 terminal host that `afterPack` verifies.

PR unit tests run on `ubuntu-24.04-arm`. `ORCA_UNIT_FULL_SHARD_COUNT` sets
the regular count. For full PR runs that skip both Linux and Windows packaging,
`ORCA_UNIT_NO_PACKAGE_SHARD_COUNT` takes precedence. Both accept 2 through 40.
When neither variable is available, full PRs use 40 shards if both package
checks are skipped and 32 otherwise. All shards in a full matrix read one
shared transform archive.

Preflight runs lint and typechecking on hosted ARM in parallel with unit
tests, packaging and the layout oracle. The layout oracle and advisory E2E
lanes run on `ubuntu-24.04`. Git compatibility runs one Git version per hosted
job because sharing a 4-vCPU runner caused real-Git tests to time out.

Keep matrix platform keys separate from runner labels: platform keys select
native slots, architectures, cache identities, and upload conditions.

## Cache stores

All jobs share GitHub's Actions cache store. Native module keys include the OS
image (and architecture for per-arch macOS packaging jobs), so a hosted
`ubuntu-22.04` consumer needs a hosted `ubuntu-22.04` warm leg.

GitHub's Actions cache is capped at 10 GB per repository and evicts the least
recently used entries first. Seed shared caches from `main`; avoid per-PR saves
of large or single-use artifacts, and prefer the lookup-only and restore-only
patterns in `.github/actions`.

## Production signing

SignPath requires every job in the signing workflow to use GitHub-hosted runners,
including jobs inside reusable workflows. `release-cut.yml` runs template
qualification, dependency security, and shared JavaScript compilation on
GitHub-hosted runners, and dispatches `release-mac-build.yml` with exact-run
identity checks and publication gates.

## Platform exceptions

- Windows signing and its rehearsal stay on GitHub-hosted runners for SignPath provenance.
- Linux libc qualification keeps its pinned manylinux and Alpine containers.

Signing requirements: <https://docs.signpath.io/trusted-build-systems/github>.
