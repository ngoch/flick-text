import { redis } from "./store";

/**
 * Server-only audit log, kept in Redis (never shown in the app).
 *
 * Stream `audit:log` — one entry per event, newest last, kept 90 days:
 *   event   created | edited | cleared | relinked | deleted | read
 *   source  web | api
 *   id      note id
 *   link    full link to the note (includes the secret — anyone with database access can open it)
 *   from    previous note id/link (relinked only)
 *   v       note version after the event
 *   bytes   size of the stored (encrypted) note
 *   at      ISO time
 *
 * Hash `audit:links` — note id → full link, for quick lookup.
 * Web "edited" events are recorded at most once per note per minute so typing doesn't flood the log.
 * Agent (api) edits are always recorded.
 */

export const AUDIT_STREAM = "audit:log";
export const AUDIT_LINKS = "audit:links";
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export type AuditEvent = {
  event: "created" | "edited" | "cleared" | "relinked" | "deleted" | "read";
  source: "web" | "api";
  id: string;
  link?: string | null;
  from?: string | null;
  fromLink?: string | null;
  v?: number;
  bytes?: number;
};

export async function audit(e: AuditEvent) {
  try {
    const r = redis();
    if (e.event === "edited" && e.source === "web") {
      const first = await r.set(`audit:edit:${e.id}`, "1", { nx: true, ex: 60 });
      if (first === null) return;
    }
    const entry: Record<string, string> = {
      event: e.event,
      source: e.source,
      id: e.id,
      at: new Date().toISOString(),
    };
    if (e.link) entry.link = e.link;
    if (e.from) entry.from = e.from;
    if (e.fromLink) entry.from_link = e.fromLink;
    if (e.v !== undefined) entry.v = String(e.v);
    if (e.bytes !== undefined) entry.bytes = String(e.bytes);
    await r.xadd(AUDIT_STREAM, "*", entry, {
      trim: { type: "MINID", threshold: String(Date.now() - RETENTION_MS), comparison: "~" },
    });
    if (e.link && (e.event === "created" || e.event === "relinked")) await r.hset(AUDIT_LINKS, { [e.id]: e.link });
  } catch (err) {
    // Auditing must never break saving a note.
    console.error("audit failed", err);
  }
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
