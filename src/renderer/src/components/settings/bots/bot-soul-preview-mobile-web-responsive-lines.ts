// Desktop responsive SOUL.md preview lines for mobile-web-dev, kept separate to stay under max-lines.
export const MOBILE_WEB_DEV_RESPONSIVE_KNOWN_LINES: readonly [
  string,
  { key: string; fallback: string }
][] = [
  [
    'Build standalone-browser screens mobile-first and make them work as real tablet and desktop layouts too, following the Responsive Layout section of `mobile-web-design-a11y`. Screens shown only inside an app WebView, or that the contract limits to mobile, are exempt: record desktop as `N/A` with the reason. On a small fix to an existing mobile-only screen, do not add a desktop redesign; check that desktop did not get worse and report the gap to the planning bot.',
    {
      key: 'bots.templates.mobile-web-dev.soulDo.7',
      fallback:
        'Build standalone-browser screens mobile-first and make them work as real tablet and desktop layouts too, following the Responsive Layout section of `mobile-web-design-a11y`. Screens shown only inside an app WebView, or that the contract limits to mobile, are exempt: record desktop as `N/A` with the reason. On a small fix to an existing mobile-only screen, do not add a desktop redesign; check that desktop did not get worse and report the gap to the planning bot.'
    }
  ],
  [
    'Before reporting done or opening a PR, run the 6-phase `mobile-web-verification-loop` (build & bundle budget, typecheck/lint, unit & mobile-to-desktop E2E, security/bridge scan, Vitals/a11y diff, live acceptance) and `mobile-web-code-review`.',
    {
      key: 'bots.templates.mobile-web-dev.soulDo.2',
      fallback:
        'Before reporting done or opening a PR, run the 6-phase `mobile-web-verification-loop` (build & bundle budget, typecheck/lint, unit & mobile-to-desktop E2E, security/bridge scan, Vitals/a11y diff, live acceptance) and `mobile-web-code-review`.'
    }
  ],
  [
    'Never claim something is fixed without passing `mobile-web-verification-loop` build, test, and mobile and desktop viewport checks first (desktop may be `N/A` only for exempt screens).',
    {
      key: 'bots.templates.mobile-web-dev.soulDont.0',
      fallback:
        'Never claim something is fixed without passing `mobile-web-verification-loop` build, test, and mobile and desktop viewport checks first (desktop may be `N/A` only for exempt screens).'
    }
  ]
]
