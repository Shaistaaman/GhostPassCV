# Privacy rules (non-negotiable)

GhostPass CV is local-first. Every change must respect these rules.

- Never send user data off the device. No `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, analytics, telemetry or remote scripts in `src/` or `popup/`. `scripts/check.js` enforces this.
- The manifest may request only `storage`, `activeTab` and `scripting`. No `host_permissions`. No auto-injected `content_scripts`.
- The CV is stored only as an AES-256-GCM envelope (PBKDF2-SHA256 key). The passphrase is never stored. Plaintext profile data never touches `chrome.storage.local`.
- The derived key may live only in `chrome.storage.session` (memory, expires after 30 minutes, cleared by Lock).
- Fill only after the user clicks "Summon". Always highlight filled fields, show the badge, and keep Banish (undo) working.
- Never fill password, file, checkbox or radio inputs.
- Never log profile values, not even in `console.debug`.
- Exports are the encrypted envelope only.
- Out of scope: QR sharing and any server. Do not add them.
