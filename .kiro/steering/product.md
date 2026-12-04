# GhostPass CV: product and tech context

Chrome (Manifest V3) extension. The user stores their academic and work history once, encrypted on their device. One click ("Summon") fills job and university forms. The user reviews, edits and submits.

## Layout
- `manifest.json`: MV3, strict CSP, minimal permissions.
- `src/crypto.js`: vault encryption. `src/profile.js`: data model plus derived values (full name, total experience, most recent job and degree). `src/matcher.js`: pure field classifier, shared with the MCP server. `src/content.js` and `src/ghost.css`: injected on click only.
- `popup/`: UI. Classic scripts (no bundler, no dependencies).
- `test-forms/`: fixture forms. `data-expect` marks the profile key each field should map to.
- `mcp/`: stdio MCP server (`list_fixtures`, `analyze_fixture`, `classify_label`).
- `scripts/`: `check.js` (syntax, privacy, manifest) and `commit-guard.js` (secret scan).

## Conventions
- Plain JavaScript, no frameworks, no build step. Keep files small.
- Dates: `YYYY-MM` for jobs and education, `YYYY-MM-DD` for date of birth.
- Adding a fill key: update `derive()` in `profile.js`, add a rule in `matcher.js`, add a fixture field with `data-expect`, then run `analyze_fixture` and `npm run check`.
- Matcher rules: order matters, specific before general. Use the third element of a rule (exclusion regex) to stop false positives such as "Company name" matching full name.

## Known v1 limits
- Fills the most recent job and most recent education only. Repeating sections ("Add another job") are not handled.
- Top frame only. No shadow DOM or cross-origin iframes.
