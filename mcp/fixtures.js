'use strict';
/* Fixture helpers shared by the MCP server. Reads test-forms/*.html and runs the real matcher on them. */
const fs = require('fs');
const path = require('path');
const { classify } = require('../src/matcher.js');

const DIR = path.join(__dirname, '..', 'test-forms');

const list = () => fs.readdirSync(DIR).filter((f) => f.endsWith('.html')).map((f) => f.replace(/\.html$/, ''));

function read(name) {
  if (!/^[a-z0-9-]+$/i.test(name)) throw new Error('Invalid fixture name');
  return fs.readFileSync(path.join(DIR, `${name}.html`), 'utf8');
}

const attrs = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)) out[m[1].toLowerCase()] = m[2];
  return out;
};

/** Classify every input/textarea/select in a fixture and compare with data-expect. */
function analyze(name) {
  const html = read(name);
  const labels = {};
  for (const m of html.matchAll(/<label[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/label>/gi)) {
    labels[m[1]] = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const rows = [];
  for (const m of html.matchAll(/<(input|textarea|select)\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    if (['password', 'submit', 'hidden'].includes((a.type || '').toLowerCase())) continue;
    const hit = classify({
      label: labels[a.id], aria: a['aria-label'], placeholder: a.placeholder,
      name: a.name, id: a.id, autocomplete: a.autocomplete, type: a.type
    });
    const expected = a['data-expect'] || null;
    const got = hit ? hit.key : null;
    rows.push({ field: a.id || a.name || a.placeholder || a['aria-label'], label: labels[a.id] || null, expected, got, ok: expected === got });
  }
  return rows;
}

module.exports = { list, read, analyze, classify };
