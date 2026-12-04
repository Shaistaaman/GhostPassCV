/* GhostPass CV - content script. Injected on demand (user clicks "Summon"), never automatically.
 * Fills matching fields, highlights them, and offers a one-click undo ("Banish"). */
(function () {
  'use strict';
  if (window.__ghostpassLoaded) return;
  window.__ghostpassLoaded = true;

  const { classify, norm } = globalThis.GhostMatcher;
  const SKIP_TYPES = new Set(['hidden', 'password', 'submit', 'button', 'reset', 'image', 'file', 'checkbox', 'radio', 'range', 'color']);
  const DATE_KEYS = new Set(['dob', 'jobStart', 'jobEnd', 'eduStart', 'eduEnd']);
  let undoStack = [];

  function textOf(node) {
    return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function labelText(el) {
    const parts = [];
    if (el.labels && el.labels.length) for (const l of el.labels) parts.push(textOf(l));
    const by = el.getAttribute('aria-labelledby');
    if (by) for (const id of by.split(/\s+/)) parts.push(textOf(document.getElementById(id)));
    if (!parts.join('').trim()) parts.push(textOf(el.closest('label')));
    if (!parts.join('').trim()) {
      const box = el.closest('div, li, td, fieldset, p, section');
      const near = box && box.querySelector('label, legend');
      if (near && !near.contains(el)) parts.push(textOf(near));
    }
    return parts.join(' ').trim().slice(0, 120);
  }

  function isUsable(el) {
    if (el.disabled || el.readOnly) return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (el.tagName === 'INPUT' && SKIP_TYPES.has(type)) return false;
    const r = el.getClientRects();
    return r.length > 0 && getComputedStyle(el).visibility !== 'hidden';
  }

  function formatValue(el, key, value) {
    if (!DATE_KEYS.has(key)) return value;
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'date') return /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : value;
    if (type === 'month') return value.slice(0, 7);
    return value;
  }

  function pickOption(select, value) {
    const v = norm(value);
    let loose = null;
    for (const o of select.options) {
      const t = norm(o.textContent);
      const ov = norm(o.value);
      if (!t && !ov) continue;
      if (t === v || ov === v) return o;
      if (!loose && t.length > 2 && (t.includes(v) || v.includes(t))) loose = o;
    }
    return loose;
  }

  function setNative(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function fill(values, options) {
    banish(true);
    const overwrite = !!(options && options.overwrite);
    const used = new Map(); // form -> Set(keys): fill each key once per form
    const filled = [];
    let delay = 0;

    for (const el of document.querySelectorAll('input, textarea, select')) {
      if (!isUsable(el)) continue;
      if (!overwrite && el.value && el.tagName !== 'SELECT') continue;

      const label = labelText(el);
      const hit = classify({
        label, aria: el.getAttribute('aria-label'), placeholder: el.getAttribute('placeholder'),
        name: el.getAttribute('name'), id: el.id, autocomplete: el.getAttribute('autocomplete'),
        type: el.getAttribute('type')
      });
      if (!hit || values[hit.key] == null) continue;

      const scope = el.form || document;
      if (!used.has(scope)) used.set(scope, new Set());
      if (used.get(scope).has(hit.key)) continue;

      const value = formatValue(el, hit.key, String(values[hit.key]));
      const previous = el.value;
      if (el.tagName === 'SELECT') {
        const option = pickOption(el, value);
        if (!option || (!overwrite && el.selectedIndex > 0)) continue;
        setNative(el, option.value);
      } else {
        setNative(el, value);
      }

      used.get(scope).add(hit.key);
      undoStack.push({ el, previous });
      el.classList.add('ghostpass-filled');
      el.style.setProperty('--ghostpass-delay', `${delay}ms`);
      delay += 90;
      filled.push({ key: hit.key, label: label || el.getAttribute('name') || el.id || hit.key });
    }

    if (filled.length) showBadge(filled.length);
    return { ok: true, filled };
  }

  function banish(silent) {
    for (const { el, previous } of undoStack.reverse()) {
      setNative(el, previous);
      el.classList.remove('ghostpass-filled');
      el.style.removeProperty('--ghostpass-delay');
    }
    undoStack = [];
    const badge = document.getElementById('ghostpass-badge');
    if (badge) badge.remove();
    return { ok: true, silent: !!silent };
  }

  function showBadge(count) {
    const badge = document.createElement('div');
    badge.id = 'ghostpass-badge';
    badge.className = 'ghostpass-badge';

    const text = document.createElement('span');
    text.textContent = `\u{1F47B} ${count} field${count === 1 ? '' : 's'} possessed. Review everything before you submit.`;

    const undo = document.createElement('button');
    undo.type = 'button';
    undo.textContent = 'Banish';
    undo.addEventListener('click', () => banish());

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '\u00D7';
    close.setAttribute('aria-label', 'Dismiss');
    close.addEventListener('click', () => badge.remove());

    badge.append(text, undo, close);
    document.documentElement.appendChild(badge);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'ghost:fill') sendResponse(fill(msg.values || {}, msg.options));
    else if (msg && msg.type === 'ghost:banish') sendResponse(banish());
    return false;
  });
})();
