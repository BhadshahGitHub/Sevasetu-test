/* ==========================================================================
   SevaSetu — vault-crypto.js (Pure Browser AES-256-GCM Encryption)
   Zero dependencies · uses native Web Crypto API
   Format: [16-byte random salt][12-byte random IV][AES-256-GCM ciphertext]
   ========================================================================== */
(() => {
  'use strict';

  const enc = new TextEncoder();
  const ITERATIONS = 100000;

  function generatePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    let p = '';
    for (let i = 0; i < 8; i++) p += chars[arr[i] % chars.length];
    return `SS-${p.slice(0, 4)}-${p.slice(4, 8)}`;
  }

  async function deriveKey(password, salt) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(String(password || '')),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBlob(blob, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt);
    const plain = new Uint8Array(await blob.arrayBuffer());
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    const out = new Uint8Array(salt.length + iv.length + cipher.length);
    out.set(salt, 0);
    out.set(iv, salt.length);
    out.set(cipher, salt.length + iv.length);
    return new Blob([out], { type: 'application/octet-stream' });
  }

  async function decryptArrayBuffer(buffer, password, mimeType = 'image/jpeg') {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 32) throw new Error('Invalid encrypted file (.enc).');
    const salt = bytes.slice(0, 16);
    const iv = bytes.slice(16, 28);
    const cipher = bytes.slice(28);
    const key = await deriveKey(password, salt);
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      return new Blob([plain], { type: mimeType });
    } catch (_) {
      throw new Error('Wrong password ya file corrupt hai.');
    }
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  window.SevaVaultCrypto = { generatePassword, encryptBlob, decryptArrayBuffer, blobToBase64 };
})();
