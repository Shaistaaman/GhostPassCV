# 👻 GhostPass CV

Summon your full academic and work history into any form. Encrypted on your device. No servers, no accounts.

Store your CV once. On a job or university form, click **Summon**. The ghost fills the fields it recognises, highlights each one, and waits. You read, fix anything, and submit.

## Why it is different
- **Local only.** The vault is AES-256-GCM encrypted (PBKDF2-SHA256, 310k iterations). The passphrase is never stored. The extension's CSP forbids network connections (`connect-src 'none'`).
- **CV-aware.** Derives full name, current company and title, latest degree and graduation year. Computes **total experience** from your job dates and counts overlapping jobs once.
- **Visible and reversible.** Fills only after you click. Every filled field glows. **Banish** restores the previous values.
- **Minimal permissions.** `storage`, `activeTab`, `scripting`. No host permissions, no auto-injected scripts.

## Install (no Web Store needed)
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and choose this folder.
3. Pin the 👻 icon, open it, and create a vault passphrase.

## Try it
```bash
npm run serve        # serves test-forms/ at http://localhost:8080
```
Open `http://localhost:8080/job.html` or `university.html`, then click the ghost, then **Summon**.

Tip: the file picker can close the popup on some systems. Use **Vault > Open in a tab** for import.

## Develop
```bash
npm run check        # syntax, no-network scan, manifest permission check
npm run mcp          # fixtures MCP server (stdio)
npm run icons        # regenerate icons
```

## Built with Kiro
| Feature | Where |
|---|---|
| Specs (EARS) | `.kiro/specs/autofill/` requirements, design, tasks |
| Steering | `.kiro/steering/` privacy rules, product context, UI tone |
| Hooks | `.kiro/hooks/`: `check-on-save` runs the privacy and syntax gate. `block-secret-commits` stops `git commit` when the staged diff holds secrets or an exported vault |
| MCP | `mcp/server.js`: `analyze_fixture` runs the real matcher over `test-forms/` and compares with `data-expect` |

Register the MCP server in `.kiro/settings/mcp.json`:
```json
{
  "mcpServers": {
    "ghostpass-fixtures": {
      "command": "node",
      "args": ["mcp/server.js"],
      "autoApprove": ["list_fixtures", "analyze_fixture", "classify_label"]
    }
  }
}
```

## Known limits (v1)
- Fills the most recent job and education. "Add another job" sections are not handled yet.
- Top-level page only: no shadow DOM or cross-origin iframes.
- No sharing. QR and network sharing are intentionally out of scope: a QR code cannot hold a full CV, and real sharing needs a server.
- If you forget the passphrase the vault cannot be recovered.

## License
MIT
