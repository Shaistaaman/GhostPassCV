#!/usr/bin/env node
'use strict';
/* PreToolUse guard: when the agent is about to run `git commit`, scan the staged diff for secrets.
 * Reads the hook payload from stdin. Exit 2 blocks the command and shows stderr to the agent. */
const { execFileSync } = require('child_process');

let input = '';
process.stdin.on('data', (c) => { input += c; });
process.stdin.on('end', () => {
  if (!/\bgit\s+commit\b/.test(input)) process.exit(0);

  let diff = '';
  try { diff = execFileSync('git', ['diff', '--cached', '-U0'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }); }
  catch (_) { process.exit(0); }

  const PATTERNS = [
    [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
    [/-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/, 'private key'],
    [/gh[pousr]_[A-Za-z0-9]{36,}/, 'GitHub token'],
    [/\bsk-[A-Za-z0-9]{32,}\b/, 'API secret key'],
    [/(api[_-]?key|secret|token|passphrase|password)\s*[:=]\s*['"][^'"\s]{8,}['"]/i, 'hard-coded credential'],
    [/ghostpass-vault.*\.json/i, 'exported vault file']
  ];

  const hits = [];
  for (const line of diff.split('\n')) {
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    for (const [re, name] of PATTERNS) if (re.test(line)) hits.push(`${name}: ${line.slice(0, 80)}`);
  }
  const files = execFileSync('git', ['diff', '--cached', '--name-only'], { encoding: 'utf8' }).split('\n');
  for (const f of files) if (/ghostpass-vault.*\.json$/i.test(f)) hits.push(`exported vault staged: ${f}`);

  if (hits.length) {
    console.error(`Commit blocked. Possible secrets in the staged changes:\n- ${hits.join('\n- ')}\nRemove them, then commit again.`);
    process.exit(2);
  }
  process.exit(0);
});
