# demolab skill notices

The built-in bot template skills `web-design-craft` (`ui-ux-design`) and `product-research`
(`product-planning`) are modified versions of `gemini-frontend-design` 1.0.0 and `deep-research` 1.0.0
from https://github.com/google-gemini/demolab (commit `19edd061dae1c4d792928177b7b8a16f0de8e7b6`),
by Google Gemini, under the Apache License 2.0; see `LICENSE-APACHE-2.0`. Upstream has no NOTICE file.

- `web-design-craft`: shortened, rules that conflict with `sample-design` removed, Korean text, review
  and evidence rules added.
- `product-research`: limited to explicit requests, fewer subagents, evidence labels, privacy and
  product-planning report rules added.
- Installed bots receive the license in each skill's `references/LICENSE-APACHE-2.0.txt`, and each
  `SKILL.md` states the source and the changes. Nothing reads upstream at runtime.
