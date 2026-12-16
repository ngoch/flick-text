import { SECRET_RE, decryptText, deriveNote, encryptText, newSecret } from "./crypto";
import { MAX_CIPHERTEXT, hashAuth, readNoteRaw, redis, writeNote } from "./store";

/** Server-side helpers behind the AI-agent API (plain text in, plain text out). */

export const MAX_TEXT_BYTES = 280_000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public hint: string,
  ) {
    super(code);
  }
}

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, if-match",
  "Access-Control-Expose-Headers": "etag, x-flick-link, x-flick-version",
};

const base = { "Cache-Control": "no-store", ...CORS };

export function apiJson(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...base, ...extra } });
}

export function apiText(text: string, status = 200, extra: Record<string, string> = {}) {
  return new Response(text, { status, headers: { ...base, "Content-Type": "text/plain; charset=utf-8", ...extra } });
}

export function apiError(e: unknown) {
  if (e instanceof ApiError) return apiJson({ error: e.code, hint: e.hint }, e.status);
  console.error("agent api failed", e);
  return apiJson({ error: "unavailable", hint: "Temporary problem on our side. Retry in a few seconds." }, 503);
}

/** Accepts a bare key, a full Flick link (…/#key), or a URL-encoded link. */
export function parseKey(raw: string): string {
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {}
  const hashAt = s.lastIndexOf("#");
  if (hashAt >= 0) s = s.slice(hashAt + 1);
  if (!SECRET_RE.test(s)) {
    throw new ApiError(
      400,
      "invalid_key",
      "Use the 32-character key after the # in a Flick link, e.g. /api/v1/notes/AbC…xyz. You can also pass the whole link, URL-encoded.",
    );
  }
  return s;
}

/** Reads the request body as text: raw text/plain, or JSON {"text": "..."}. */
export async function readBodyText(req: Request): Promise<string> {
  const type = req.headers.get("content-type") ?? "";
  const raw = await req.text();
  let text = raw;
  if (type.includes("application/json")) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.text !== "string") throw new Error();
      text = parsed.text;
    } catch {
      throw new ApiError(400, "invalid_body", 'Send JSON like {"text": "your text"}, or send the text itself as text/plain.');
    }
  }
  if (new TextEncoder().encode(text).length > MAX_TEXT_BYTES) {
    throw new ApiError(413, "too_large", `Text is over ${MAX_TEXT_BYTES / 1000} KB. Send less text.`);
  }
  return text;
}

/** Simple fixed-window rate limit per client IP. */
export async function rateLimit(req: Request, bucket: string, perMinute: number) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const key = `rl:${bucket}:${ip}:${Math.floor(Date.now() / 60_000)}`;
  const n = await redis().incr(key);
  if (n === 1) await redis().expire(key, 70);
  if (n > perMinute) throw new ApiError(429, "rate_limited", `Too many requests. Limit is ${perMinute} per minute. Wait a minute and retry.`);
}

function wantsJson(req: Request) {
  const url = new URL(req.url);
  return url.searchParams.get("format") === "json" || (req.headers.get("accept") ?? "").includes("application/json");
}

async function encryptChecked(key: CryptoKey, text: string) {
  const c = await encryptText(key, text);
  if (c.length > MAX_CIPHERTEXT) throw new ApiError(413, "too_large", "Text is too long. Send less text.");
  return c;
}

export async function createNote(req: Request, text: string) {
  const secret = newSecret();
  const n = await deriveNote(secret);
  const c = await encryptChecked(n.key, text);
  const r = await writeNote(n.id, hashAuth(n.auth), 0, c, false, secret);
  if (Number(r[0]) !== 1) throw new ApiError(503, "unavailable", "Could not create the note. Retry.");
  const origin = originOf(req);
  const link = linkFor(origin, secret);
  return {
    link,
    key: secret,
    api_url: `${origin}/api/v1/notes/${secret}`,
    version: 1,
    chars: text.length,
    expires: "7 days after last use",
  };
}

async function load(secret: string) {
  const n = await deriveNote(secret);
  const r = await readNoteRaw(n.id, hashAuth(n.auth));
  const code = Number(r[0]);
  if (code !== 1) {
    throw new ApiError(404, "not_found", "No note at this link. It was moved to a new link, or expired after 7 days without use.");
  }
  return { n, v: Number(r[1]), text: await decryptText(n.key, String(r[2])), updated: Number(r[3]) };
}

export async function readNoteData(req: Request, secret: string) {
  const { v, text, updated } = await load(secret);
  return { text, version: v, updated_at: new Date(updated).toISOString(), link: linkFor(originOf(req), secret), chars: text.length };
}

export async function readNote(req: Request, secret: string) {
  const { v, text, updated } = await load(secret);
  const link = linkFor(originOf(req), secret);
  const headers = { ETag: `"${v}"`, "X-Flick-Version": String(v), "X-Flick-Link": link };
  if (wantsJson(req)) {
    return apiJson({ text, version: v, updated_at: new Date(updated).toISOString(), link, chars: text.length }, 200, headers);
  }
  return apiText(text, 200, headers);
}

/** Replace the whole text, or append to it. Merges safely with people editing at the same time. */
export async function writeText(req: Request, secret: string, incoming: string, mode: "replace" | "append") {
  const { link, version, chars } = await writeTextData(req, secret, incoming, mode);
  return apiJson({ ok: true, link, version, chars }, 200, { ETag: `"${version}"` });
}

export async function writeTextData(req: Request, secret: string, incoming: string, mode: "replace" | "append") {
  const origin = originOf(req);
  const link = linkFor(origin, secret);
  const ifMatch = req.headers.get("if-match")?.replace(/"/g, "");
  for (let attempt = 0; attempt < 6; attempt++) {
    const { n, v, text } = await load(secret);
    if (ifMatch && ifMatch !== String(v)) {
      throw new ApiError(412, "version_mismatch", `The note changed (now version ${v}). Read it again, then retry with If-Match: "${v}".`);
    }
    const next = mode === "replace" ? incoming : text.length === 0 ? incoming : text.endsWith("\n") ? text + incoming : `${text}\n${incoming}`;
    const c = await encryptChecked(n.key, next);
    const r = await writeNote(n.id, hashAuth(n.auth), v, c, false, secret);
    const code = Number(r[0]);
    if (code === 0) throw new ApiError(404, "not_found", "No note at this link. It was moved to a new link or expired.");
    if (code === 1) {
      return { link, version: Number(r[1]), chars: next.length, text: next };
    }
    // code 2: someone saved in between — reload and try again
  }
  throw new ApiError(409, "busy", "The note is being edited heavily right now. Retry in a moment.");
}

/** Full link for a secret, using the address the request came in on. */
export function linkFor(origin: string, secret: string) {
  return `${origin}/#${secret}`;
}

export function originOf(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
