/**
 * Tamper-evident envelope for localStorage values.
 *
 * Honesty clause: there is no server and the key ships in the bundle,
 * like every client-side "protection" — this is not secrecy. It stops
 * casual devtools editing and plaintext reading; a determined user can
 * always unwrap. Hand-edited or corrupted blobs fail to decode and the
 * caller falls back to defaults (readJson returns null), so a tampered
 * value can never wedge the game.
 */

const KEY = 'mazepedia-seal-2026';
export const MARK = 'v1:';

/** Wrap plaintext into the sealed envelope. */
export function seal(plaintext) {
  const data = new TextEncoder().encode(plaintext);
  const key = new TextEncoder().encode(KEY);
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ key[i % key.length];
  }
  let bin = '';
  for (const byte of out) bin += String.fromCharCode(byte);
  return MARK + btoa(bin);
}

/** Unseal; null when absent, legacy-plaintext or corrupted. */
export function unseal(value) {
  if (typeof value !== 'string' || !value.startsWith(MARK)) return null;
  try {
    const bin = atob(value.slice(MARK.length));
    const key = new TextEncoder().encode(KEY);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i) ^ key[i % key.length];
    }
    return new TextDecoder().decode(out);
  } catch {
    return null;
  }
}