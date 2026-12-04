/* GhostPass CV - vault encryption (Web Crypto: PBKDF2-SHA256 -> AES-256-GCM).
 * The passphrase is never stored. Only the salt, IV and ciphertext are persisted. */
(function (g) {
  'use strict';
  const ITERATIONS = 310000;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const toB64 = (buf) => {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  };
  const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

  async function deriveKey(passphrase, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  async function encrypt(key, saltB64, obj, iterations) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { v: 1, kdf: 'PBKDF2-SHA256', iter: iterations || ITERATIONS, salt: saltB64, iv: toB64(iv), data: toB64(data) };
  }

  async function decrypt(key, envelope) {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(envelope.iv) }, key, fromB64(envelope.data));
    return JSON.parse(dec.decode(plain));
  }

  async function createVault(passphrase, profile) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(passphrase, salt, ITERATIONS);
    const envelope = await encrypt(key, toB64(salt), profile, ITERATIONS);
    return { key, envelope };
  }

  /** Throws if the passphrase is wrong (AES-GCM authentication fails). */
  async function unlock(passphrase, envelope) {
    const key = await deriveKey(passphrase, fromB64(envelope.salt), envelope.iter || ITERATIONS);
    const profile = await decrypt(key, envelope);
    return { key, profile };
  }

  const exportKey = (key) => crypto.subtle.exportKey('jwk', key);
  const importKey = (jwk) => crypto.subtle.importKey('jwk', jwk, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

  function isEnvelope(o) {
    return !!o && o.v === 1 && ['salt', 'iv', 'data'].every((k) => typeof o[k] === 'string');
  }

  g.GhostCrypto = { ITERATIONS, createVault, unlock, encrypt, decrypt, exportKey, importKey, isEnvelope };
})(globalThis);
