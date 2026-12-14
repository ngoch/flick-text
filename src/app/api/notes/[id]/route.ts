import type { NextRequest } from "next/server";
import { audit, linkFor, originOf } from "@/lib/audit";
import { SECRET_RE, deriveNote } from "@/lib/crypto";
import {
  AUTH_RE,
  CIPHER_RE,
  CLIENT_RE,
  ID_RE,
  MAX_CIPHERTEXT,
  deleteNote,
  hashAuth,
  readNote,
  writeNote,
} from "@/lib/store";

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

async function guard(req: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  const { id } = await ctx.params;
  const auth = req.headers.get("x-flick-auth") ?? "";
  if (!ID_RE.test(id) || !AUTH_RE.test(auth)) return null;
  return { id, authHash: hashAuth(auth) };
}

/** The browser sends the link's secret so the audit log can record the full link. Verify it matches. */
async function verifiedLink(req: NextRequest, id: string) {
  const secret = req.headers.get("x-flick-secret") ?? "";
  if (!SECRET_RE.test(secret)) return null;
  try {
    const n = await deriveNote(secret);
    if (n.id !== id || n.auth !== req.headers.get("x-flick-auth")) return null;
    return linkFor(originOf(req), secret);
  } catch {
    return null;
  }
}

function mapStatus(code: number) {
  if (code === 0) return json({ error: "gone" }, 404);
  if (code === -1) return json({ error: "forbidden" }, 403);
  return null;
}

export async function GET(req: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  const g = await guard(req, ctx);
  if (!g) return json({ error: "bad request" }, 400);
  const clientId = req.nextUrl.searchParams.get("client") ?? "";
  const knownV = Number(req.nextUrl.searchParams.get("v") ?? "-1");
  if (!CLIENT_RE.test(clientId) || !Number.isInteger(knownV)) return json({ error: "bad request" }, 400);

  try {
    const r = await readNote(g.id, g.authHash, clientId, knownV);
    const bad = mapStatus(Number(r[0]));
    if (bad) return bad;
    if (Number(r[0]) === 1) return json({ v: Number(r[1]), here: Number(r[2]), changed: false });
    return json({ v: Number(r[1]), here: Number(r[2]), changed: true, c: String(r[3]), u: Number(r[4]) });
  } catch (e) {
    console.error("read failed", e);
    return json({ error: "unavailable" }, 503);
  }
}

export async function PUT(req: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  const g = await guard(req, ctx);
  if (!g) return json({ error: "bad request" }, 400);
  let body: { c?: unknown; baseV?: unknown; force?: unknown; reason?: unknown; from?: unknown; fromSecret?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const { c, baseV, force } = body;
  if (typeof c === "string" && c.length > MAX_CIPHERTEXT) return json({ error: "too large" }, 413);
  if (
    typeof c !== "string" ||
    c.length === 0 ||
    !CIPHER_RE.test(c) ||
    typeof baseV !== "number" ||
    !Number.isInteger(baseV) ||
    baseV < 0
  ) {
    return json({ error: "bad request" }, 400);
  }

  try {
    const r = await writeNote(g.id, g.authHash, baseV, c, force === true);
    const bad = mapStatus(Number(r[0]));
    if (bad) return bad;
    if (Number(r[0]) === 1) {
      const v = Number(r[1]);
      const link = await verifiedLink(req, g.id);
      const reason = body.reason;
      if (reason === "relink" && typeof body.from === "string" && ID_RE.test(body.from)) {
        const fromLink =
          typeof body.fromSecret === "string" && SECRET_RE.test(body.fromSecret)
            ? linkFor(originOf(req), body.fromSecret)
            : null;
        await audit({ event: "relinked", source: "web", id: g.id, link, from: body.from, fromLink, v, bytes: c.length });
      } else if (v === 1) {
        await audit({ event: "created", source: "web", id: g.id, link, v, bytes: c.length });
      } else {
        await audit({ event: reason === "clear" ? "cleared" : "edited", source: "web", id: g.id, link, v, bytes: c.length });
      }
      return json({ ok: true, v });
    }
    return json({ ok: false, v: Number(r[1]), c: String(r[2]), u: Number(r[3]) }, 409);
  } catch (e) {
    console.error("write failed", e);
    return json({ error: "unavailable" }, 503);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/notes/[id]">) {
  const g = await guard(req, ctx);
  if (!g) return json({ error: "bad request" }, 400);
  try {
    const r = await deleteNote(g.id, g.authHash);
    const bad = mapStatus(Number(r[0]));
    if (bad) return bad;
    await audit({ event: "deleted", source: "web", id: g.id, link: await verifiedLink(req, g.id) });
    return json({ ok: true });
  } catch (e) {
    console.error("delete failed", e);
    return json({ error: "unavailable" }, 503);
  }
}
