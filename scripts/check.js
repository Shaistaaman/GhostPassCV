#!/usr/bin/env node
'use strict';
/* Quality gate used by the save hook and `npm run check`:
 *  1. syntax check every JS file
 *  2. privacy scan: extension code must not use network APIs
 *  3. manifest sanity: no host permissions, no remote code */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const CODE_DIRS = ['src', 'popup'];
const NETWORK = /\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|navigator\.sendBeacon|importScripts\s*\()|https?:\/\/[^\s'"`)]*\.(js)\b/;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' || d.name.startsWith('.') ? [] : walk(p);
    return p.endsWith('.js') ? [p] : [];
  });
}

const problems = [];

for (const file of walk(root)) {
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch (e) { problems.push(`Syntax error in ${path.relative(root, file)}:\n${e.stderr}`); }
}

for (const d of CODE_DIRS) {
  for (const file of walk(path.join(root, d))) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (NETWORK.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) {
        problems.push(`Privacy rule broken: network API in ${path.relative(root, file)}:${i + 1}: ${line.trim()}`);
      }
    });
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
if (manifest.host_permissions || manifest.optional_host_permissions) problems.push('manifest.json must not request host permissions.');
if ((manifest.permissions || []).some((p) => !['storage', 'activeTab', 'scripting'].includes(p))) problems.push('manifest.json has a permission outside the allowed set (storage, activeTab, scripting).');
if (manifest.content_scripts) problems.push('manifest.json must not auto-inject content scripts. Fill only on user click.');

if (problems.length) {
  console.error(`GhostPass check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('GhostPass check passed: syntax ok, no network APIs, manifest permissions minimal.');
