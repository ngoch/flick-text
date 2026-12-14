// All encryption happens in the browser. The link looks like
//   https://host/#<secret>
// Browsers never send the #fragment to the server, so the secret stays
// with the people who hold the link. From it we derive:
//   id   – where the encrypted note is stored
//   auth – proves you hold the link (server only keeps its hash)
//   key  – AES-256-GCM key that locks the text

const te = new TextEncoder();
const td = new TextDecoder();
const SALT = te.encode("flick/v1");

export function toB64u(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64u(str: string): Uint8Array<ArrayBuffer> {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const SECRET_RE = /^[A-Za-z0-9_-]{32}$/;

export function newSecret(): string {
  return toB64u(crypto.getRandomValues(new Uint8Array(24))); // 192 bits
}

export type NoteKeys = { secret: string; id: string; auth: string; key: CryptoKey };

export async function deriveNote(secret: string): Promise<NoteKeys> {
  const base = await crypto.subtle.importKey("raw", fromB64u(secret), "HKDF", false, [
    "deriveBits",
    "deriveKey",
  ]);
  const params = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: SALT, info: te.encode(info) });
  const [idBits, authBits, key] = await Promise.all([
    crypto.subtle.deriveBits(params("id"), base, 128),
    crypto.subtle.deriveBits(params("auth"), base, 256),
    crypto.subtle.deriveKey(params("key"), base, { name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]),
  ]);
  return {
    secret,
    id: toB64u(new Uint8Array(idBits)),
    auth: toB64u(new Uint8Array(authBits)),
    key,
  };
}

export async function encryptText(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(text)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return toB64u(out);
}

export async function decryptText(key: CryptoKey, payload: string): Promise<string> {
  const bytes = fromB64u(payload);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return td.decode(pt);
}
