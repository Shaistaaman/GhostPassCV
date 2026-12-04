#!/usr/bin/env node
'use strict';
/* GhostPass CV MCP server (stdio, zero dependencies).
 * Gives Kiro three tools for developing the field matcher against real HTML:
 *   list_fixtures, analyze_fixture, classify_label.
 * It reads local files only and makes no network calls. */
const readline = require('readline');
const fx = require('./fixtures.js');

const TOOLS = [
  {
    name: 'list_fixtures',
    description: 'List the HTML test forms in test-forms/.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'analyze_fixture',
    description: 'Run the GhostPass field matcher on a fixture form and compare each field with its data-expect value. Returns a table plus a mismatch count.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Fixture name, e.g. "job"' } }, required: ['name'] }
  },
  {
    name: 'classify_label',
    description: 'Classify one field description and return the profile key the matcher would fill.',
    inputSchema: {
      type: 'object',
      properties: {
        label: { type: 'string' }, placeholder: { type: 'string' }, name: { type: 'string' },
        id: { type: 'string' }, aria: { type: 'string' }, autocomplete: { type: 'string' }, type: { type: 'string' }
      }
    }
  }
];

const text = (s) => ({ content: [{ type: 'text', text: typeof s === 'string' ? s : JSON.stringify(s, null, 2) }] });

function callTool(name, args = {}) {
  switch (name) {
    case 'list_fixtures': return text(fx.list());
    case 'analyze_fixture': {
      const rows = fx.analyze(String(args.name || ''));
      const bad = rows.filter((r) => !r.ok);
      return text({ fixture: args.name, fields: rows.length, mismatches: bad.length, rows });
    }
    case 'classify_label': return text(fx.classify(args) || { key: null });
    default: throw new Error(`Unknown tool: ${name}`);
  }
}

function handle(msg) {
  const { id, method, params } = msg;
  const reply = (result) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`);
  const fail = (code, message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } })}\n`);
  if (id === undefined) return; // notification
  try {
    if (method === 'initialize') {
      reply({
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'ghostpass-fixtures', version: '0.1.0' }
      });
    } else if (method === 'tools/list') reply({ tools: TOOLS });
    else if (method === 'tools/call') reply(callTool(params.name, params.arguments));
    else if (method === 'ping') reply({});
    else fail(-32601, `Method not found: ${method}`);
  } catch (e) {
    if (method === 'tools/call') reply({ isError: true, content: [{ type: 'text', text: e.message }] });
    else fail(-32603, e.message);
  }
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  try { handle(JSON.parse(line)); } catch (_) { /* ignore malformed input */ }
});
