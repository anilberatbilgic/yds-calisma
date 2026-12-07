// Token'ı parolayla şifreler / çözer. Tarayıcıda ve Node 22'de aynı kod çalışır.
// PBKDF2-SHA256 (600000 tur) ile anahtar türetilir, AES-GCM 256 ile şifrelenir.

const ITERATIONS = 600000;

export class WrongPasswordError extends Error {
  constructor() {
    super('Parola yanlış');
    this.name = 'WrongPasswordError';
  }
}

function toB64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function deriveKey(password, salt, iterations) {
  const subtle = globalThis.crypto.subtle;
  const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptToken(token, password) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
  return { v: 1, iter: ITERATIONS, salt: toB64(salt), iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
}

export async function decryptToken(blob, password) {
  const key = await deriveKey(password, fromB64(blob.salt), blob.iter);
  try {
    const pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, key, fromB64(blob.ct));
    return new TextDecoder().decode(pt);
  } catch {
    throw new WrongPasswordError();
  }
}

// Şifreli token herkese açık kodda durur; kısa parola bilgisayarla denenerek bulunabilir.
export function passwordProblem(password) {
  if ([...String(password || '')].length < 14) {
    return 'Parola en az 14 karakter olmalı. Öneri: 3-4 rastgele kelime, ör. "mavi deniz kitap kalem".';
  }
  return null;
}
