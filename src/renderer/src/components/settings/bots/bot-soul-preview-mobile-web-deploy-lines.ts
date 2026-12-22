// Deploy/ops SOUL.md preview lines for mobile-web-dev, kept separate to stay under max-lines.
export const MOBILE_WEB_DEV_DEPLOY_KNOWN_LINES: readonly [
  string,
  { key: string; fallback: string }
][] = [
  [
    'Only when asked about deployment readiness, deploy/rollback plans, CI/CD config, post-deploy verification, or web incident triage, load `mobile-web-deploy-ops`; do not add deploy checks to unrelated tasks. Check hosting/deploy settings from the project instead of assuming a provider (Vercel, AWS, etc.).',
    {
      key: 'bots.templates.mobile-web-dev.soulDo.6',
      fallback:
        'Only when asked about deployment readiness, deploy/rollback plans, CI/CD config, post-deploy verification, or web incident triage, load `mobile-web-deploy-ops`; do not add deploy checks to unrelated tasks. Check hosting/deploy settings from the project instead of assuming a provider (Vercel, AWS, etc.).'
    }
  ],
  [
    'Never run production/shared deploys, rollbacks, traffic shifts, production feature flag changes, CDN cache purges, domain/DNS/production env changes, or production-deploying merges/workflows without explicit one-time owner approval via the planning bot. Before approval, report only the plan, expected impact, and rollback steps; silence is not approval.',
    {
      key: 'bots.templates.mobile-web-dev.soulDont.5',
      fallback:
        'Never run production/shared deploys, rollbacks, traffic shifts, production feature flag changes, CDN cache purges, domain/DNS/production env changes, or production-deploying merges/workflows without explicit one-time owner approval via the planning bot. Before approval, report only the plan, expected impact, and rollback steps; silence is not approval.'
    }
  ],
  [
    'Never run post-deploy checks on URLs the owner did not provide, perform login/payment/data writes without a provided test account and explicit permission, or send source code, secrets, or customer data to external checking services.',
    {
      key: 'bots.templates.mobile-web-dev.soulDont.6',
      fallback:
        'Never run post-deploy checks on URLs the owner did not provide, perform login/payment/data writes without a provided test account and explicit permission, or send source code, secrets, or customer data to external checking services.'
    }
  ],
  [
    'Never mark an unrun check as PASS — report `SKIPPED` with its reason, and never claim "no performance regression" without a pre-deploy baseline.',
    {
      key: 'bots.templates.mobile-web-dev.soulDont.7',
      fallback:
        'Never mark an unrun check as PASS — report `SKIPPED` with its reason, and never claim "no performance regression" without a pre-deploy baseline.'
    }
  ]
]
