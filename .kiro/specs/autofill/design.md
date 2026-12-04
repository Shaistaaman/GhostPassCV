# Design: GhostPass CV autofill

## Components
| Component | File | Responsibility |
|---|---|---|
| Vault | `src/crypto.js` | PBKDF2 (310k iterations) to AES-GCM key, encrypt/decrypt envelope `{v,kdf,iter,salt,iv,data}` |
| Profile | `src/profile.js` | Data model, `derive()` to a flat key/value map, experience interval merging |
| Matcher | `src/matcher.js` | `classify(hints)` returns `{key, score}` or `null`. No DOM access |
| Filler | `src/content.js` | Collect hints from the DOM, call matcher, set values, highlight, undo stack, badge |
| Popup | `popup/*` | Setup, unlock, editor, summon, banish, export, import, wipe |
| Fixtures MCP | `mcp/*` | Runs the real matcher over `test-forms/*.html` |

## Flow
1. Popup unlocks the vault. The session key goes to `chrome.storage.session`.
2. User clicks Summon. Popup injects `ghost.css`, then `matcher.js` and `content.js` into the active tab (via `activeTab`, so no host permissions).
3. Popup sends `ghost:fill` with `derive(profile)` values. Content script fills and returns the filled list.
4. `ghost:banish` restores previous values from the undo stack.

## Matching algorithm
- `autocomplete` token map wins (score 100).
- Otherwise each rule is scored per source: label 3, aria-label 2, placeholder 2, name+id 2. A rule scores only on sources where its regex matches and its exclusion regex does not.
- Highest score wins. Ties go to the earlier rule, so rule order encodes specificity. Minimum score 2. `type=email` and `type=tel` give a fallback.

## Derived experience
Each job becomes a month interval. Intervals are sorted and merged, then summed inclusively. Current jobs end at the current month.

## Security decisions
- Strict extension CSP with `connect-src 'none'`.
- No content scripts in the manifest. Code runs on click only.
- Session key is non-extractable after import and expires in 30 minutes.
- `scripts/check.js` fails the build if network APIs or extra permissions appear.

## Testing approach
Fixtures carry `data-expect`. The `analyze_fixture` MCP tool compares matcher output with expectations and reports mismatches.
