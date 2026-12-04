(() => {
  'use strict';
  const C = window.GhostCrypto;
  const P = window.GhostProfile;
  const $ = (sel) => document.querySelector(sel);

  const VAULT_KEY = 'ghostpass.vault';
  const SESSION_KEY = 'ghostpass.session';
  const AUTO_LOCK_MS = 30 * 60 * 1000;

  const state = { profile: null, key: null, envelope: null, saveTimer: null };

  if (new URLSearchParams(location.search).has('full')) document.body.classList.add('full');

  // ---------- helpers ----------
  const say = (msg, kind = 'info') => {
    const el = $('#status');
    el.textContent = msg;
    el.dataset.kind = kind;
  };

  function show(view) {
    for (const v of ['setup', 'locked', 'main']) $(`#view-${v}`).hidden = v !== view;
    $('#top-actions').hidden = view !== 'main';
  }

  function el(tag, props = {}, children = []) {
    const node = Object.assign(document.createElement(tag), props);
    for (const c of children) node.append(c);
    return node;
  }

  function field(label, value, onInput, opts = {}) {
    const input = opts.textarea
      ? el('textarea', { value: value || '' })
      : el('input', { type: opts.type || 'text', value: value || '' });
    if (opts.autocomplete) input.autocomplete = opts.autocomplete;
    input.addEventListener('input', () => { onInput(input.value); changed(); });
    const wrap = el('label', { className: opts.wide ? 'wide' : '' }, [label, input]);
    return wrap;
  }

  // ---------- persistence ----------
  async function persistSession() {
    const jwk = await C.exportKey(state.key);
    await chrome.storage.session.set({ [SESSION_KEY]: { jwk, expires: Date.now() + AUTO_LOCK_MS } });
  }

  async function save() {
    state.envelope = await C.encrypt(state.key, state.envelope.salt, state.profile, state.envelope.iter);
    await chrome.storage.local.set({ [VAULT_KEY]: state.envelope });
    await persistSession();
  }

  function changed() {
    renderDerived();
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => save().catch(() => say('The spirits failed to save your changes.', 'error')), 400);
  }

  async function lock() {
    clearTimeout(state.saveTimer);
    if (state.profile && state.key) await save().catch(() => {});
    await chrome.storage.session.remove(SESSION_KEY);
    state.profile = null;
    state.key = null;
    show('locked');
    say('Vault sealed.');
  }

  async function init() {
    const got = await chrome.storage.local.get(VAULT_KEY);
    state.envelope = got[VAULT_KEY] || null;
    if (!state.envelope) { show('setup'); return; }

    const sess = (await chrome.storage.session.get(SESSION_KEY))[SESSION_KEY];
    if (sess && sess.expires > Date.now()) {
      try {
        state.key = await C.importKey(sess.jwk);
        state.profile = normalizeProfile(await C.decrypt(state.key, state.envelope));
        await persistSession();
        renderMain();
        show('main');
        return;
      } catch (_) { /* fall through to locked */ }
    }
    await chrome.storage.session.remove(SESSION_KEY);
    show('locked');
  }

  function normalizeProfile(p) {
    const base = P.emptyProfile();
    return {
      ...base, ...p,
      personal: { ...base.personal, ...(p.personal || {}) },
      education: p.education || [],
      experience: p.experience || []
    };
  }

  // ---------- setup / unlock ----------
  $('#setup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#setup-pass').value;
    if (a.length < 8) return say('The passphrase needs at least 8 characters.', 'error');
    if (a !== $('#setup-pass2').value) return say('The passphrases do not match.', 'error');
    const { key, envelope } = await C.createVault(a, P.emptyProfile());
    state.key = key;
    state.envelope = envelope;
    state.profile = P.emptyProfile();
    await chrome.storage.local.set({ [VAULT_KEY]: envelope });
    await persistSession();
    $('#setup-pass').value = $('#setup-pass2').value = '';
    renderMain();
    show('main');
    say('Vault raised. Fill in your history below.', 'ok');
  });

  $('#unlock-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { key, profile } = await C.unlock($('#unlock-pass').value, state.envelope);
      state.key = key;
      state.profile = normalizeProfile(profile);
      await persistSession();
      $('#unlock-pass').value = '';
      renderMain();
      show('main');
      say('');
    } catch (_) {
      say('Wrong passphrase. The vault stays sealed.', 'error');
    }
  });

  $('#btn-lock').addEventListener('click', lock);

  // ---------- rendering ----------
  const PERSONAL = [
    ['firstName', 'First name', { autocomplete: 'off' }], ['lastName', 'Last name'],
    ['email', 'Email', { type: 'email', wide: true }], ['phone', 'Phone', { type: 'tel' }],
    ['dob', 'Date of birth', { type: 'date' }],
    ['address', 'Address', { wide: true }], ['city', 'City'], ['state', 'State / region'],
    ['postalCode', 'Postal code'], ['country', 'Country'],
    ['linkedin', 'LinkedIn URL', { wide: true }], ['github', 'GitHub URL', { wide: true }],
    ['website', 'Website / portfolio', { wide: true }]
  ];

  function renderMain() {
    const personal = $('#sec-personal');
    personal.replaceChildren(...PERSONAL.map(([k, label, o]) =>
      field(label, state.profile.personal[k], (v) => { state.profile.personal[k] = v; }, o || {})));

    $('#sec-summary').replaceChildren(
      field('Professional summary', state.profile.summary, (v) => { state.profile.summary = v; }, { textarea: true, wide: true }),
      field('Skills (comma separated)', state.profile.skills, (v) => { state.profile.skills = v; }, { textarea: true, wide: true })
    );
    renderEducation();
    renderExperience();
    renderDerived();
  }

  function entryCard(title, onRemove, fields) {
    const remove = el('button', { type: 'button', className: 'link danger', textContent: 'Remove' });
    remove.addEventListener('click', onRemove);
    return el('div', { className: 'entry' }, [
      el('div', { className: 'entry-head' }, [title, remove]),
      el('div', { className: 'grid' }, fields)
    ]);
  }

  function renderEducation() {
    const list = state.profile.education;
    $('#count-edu').textContent = list.length ? `(${list.length})` : '';
    $('#sec-edu').replaceChildren(...list.map((e, i) => entryCard(`Education ${i + 1}`,
      () => { list.splice(i, 1); renderEducation(); changed(); }, [
        field('Institution', e.institution, (v) => { e.institution = v; }, { wide: true }),
        field('Degree', e.degree, (v) => { e.degree = v; }),
        field('Field of study', e.field, (v) => { e.field = v; }),
        field('Start', e.startDate, (v) => { e.startDate = v; }, { type: 'month' }),
        field('End', e.endDate, (v) => { e.endDate = v; }, { type: 'month' }),
        field('GPA / grade', e.gpa, (v) => { e.gpa = v; })
      ])));
  }

  function renderExperience() {
    const list = state.profile.experience;
    $('#count-exp').textContent = list.length ? `(${list.length})` : '';
    $('#sec-exp').replaceChildren(...list.map((e, i) => {
      const current = el('input', { type: 'checkbox', checked: !!e.current });
      current.addEventListener('change', () => { e.current = current.checked; changed(); });
      const currentLabel = el('label', { className: 'check wide' }, [current, ' I currently work here']);
      return entryCard(`Job ${i + 1}`,
        () => { list.splice(i, 1); renderExperience(); changed(); }, [
          field('Company', e.company, (v) => { e.company = v; }, { wide: true }),
          field('Job title', e.title, (v) => { e.title = v; }, { wide: true }),
          field('Start', e.startDate, (v) => { e.startDate = v; }, { type: 'month' }),
          field('End', e.endDate, (v) => { e.endDate = v; }, { type: 'month' }),
          currentLabel,
          field('Responsibilities', e.description, (v) => { e.description = v; }, { textarea: true, wide: true })
        ]);
    }));
  }

  function renderDerived() {
    const d = P.derive(state.profile);
    const months = Number(d.totalExperienceMonths || 0);
    const box = $('#derived');
    box.replaceChildren();
    if (!months) {
      box.append('Add your jobs with dates and the ghost will compute your total experience.');
      return;
    }
    const y = Math.floor(months / 12);
    const m = months % 12;
    box.append('Total experience: ', el('strong', { textContent: `${y} y ${m} m` }),
      ` (${d.totalExperienceYears} years, overlapping jobs counted once)`);
  }

  $('#add-edu').addEventListener('click', () => { state.profile.education.push(P.emptyEducation()); renderEducation(); changed(); });
  $('#add-exp').addEventListener('click', () => { state.profile.experience.push(P.emptyExperience()); renderExperience(); changed(); });

  // ---------- summon / banish ----------
  async function activeTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab && tab.id && /^https?:\/\//.test(tab.url || '') ? tab : null;
  }

  $('#btn-summon').addEventListener('click', async () => {
    const tab = await activeTab();
    if (!tab) return say('The spirits cannot enter this realm. Open a web page with a form first.', 'error');
    try {
      const target = { tabId: tab.id };
      await chrome.scripting.insertCSS({ target, files: ['src/ghost.css'] });
      await chrome.scripting.executeScript({ target, files: ['src/matcher.js', 'src/content.js'] });
      const res = await chrome.tabs.sendMessage(tab.id, {
        type: 'ghost:fill',
        values: P.derive(state.profile),
        options: { overwrite: $('#opt-overwrite').checked }
      });
      const n = res.filled.length;
      say(n ? `${n} field${n === 1 ? '' : 's'} possessed. Read them, edit what is wrong, then submit.`
        : 'No empty fields matched. Try "Overwrite", or fill this one by hand.', n ? 'ok' : 'info');
    } catch (_) {
      say('The ghost could not possess this page. Reload it and try again.', 'error');
    }
  });

  $('#btn-banish').addEventListener('click', async () => {
    const tab = await activeTab();
    if (!tab) return;
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'ghost:banish' });
      say('Banished. The fields are back as they were.', 'ok');
    } catch (_) {
      say('Nothing to banish on this page.');
    }
  });

  // ---------- export / import / wipe ----------
  $('#btn-export').addEventListener('click', async () => {
    await save();
    const blob = new Blob([JSON.stringify(state.envelope, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: 'ghostpass-vault.json' });
    document.body.append(a);
    a.click();
    a.remove();
    say('Encrypted vault exported.', 'ok');
  });

  const pickFile = () => $('#file-import').click();
  for (const id of ['#btn-import', '#setup-import', '#locked-import']) $(id).addEventListener('click', pickFile);

  $('#file-import').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const envelope = JSON.parse(await file.text());
      if (!C.isEnvelope(envelope)) throw new Error('bad envelope');
      if (state.profile && !confirm('Importing replaces the vault on this device. Continue?')) return;
      await chrome.storage.local.set({ [VAULT_KEY]: envelope });
      await chrome.storage.session.remove(SESSION_KEY);
      state.envelope = envelope;
      state.profile = null;
      state.key = null;
      show('locked');
      say('Imported. Enter the passphrase that sealed this file.', 'ok');
    } catch (_) {
      say('That is not a GhostPass vault file.', 'error');
    }
  });

  async function wipe() {
    if (!confirm('This permanently deletes your vault from this device. Export it first if you want a copy. Continue?')) return;
    await chrome.storage.local.remove(VAULT_KEY);
    await chrome.storage.session.remove(SESSION_KEY);
    state.envelope = state.profile = state.key = null;
    show('setup');
    say('All data exorcised.', 'ok');
  }
  $('#btn-wipe').addEventListener('click', wipe);
  $('#locked-wipe').addEventListener('click', wipe);

  $('#btn-popout').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html?full=1') }));

  init();
})();
