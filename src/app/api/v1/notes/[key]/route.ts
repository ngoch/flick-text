import { CORS, apiError, parseKey, rateLimit, readBodyText, readNote, writeText } from "@/lib/agent";

/** GET /api/v1/notes/{key} — the note's text (plain text; add ?format=json for JSON). */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/notes/[key]">) {
  try {
    await rateLimit(req, "api", 120);
    return await readNote(req, parseKey((await ctx.params).key));
  } catch (e) {
    return apiError(e);
  }
}

/** PUT /api/v1/notes/{key} — replace the whole text. */
export async function PUT(req: Request, ctx: RouteContext<"/api/v1/notes/[key]">) {
  try {
    await rateLimit(req, "api", 120);
    const key = parseKey((await ctx.params).key);
    return await writeText(req, key, await readBodyText(req), "replace");
  } catch (e) {
    return apiError(e);
  }
}

/** POST /api/v1/notes/{key} — same as /append, for tools that prefer POST. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/notes/[key]">) {
  try {
    await rateLimit(req, "api", 120);
    const key = parseKey((await ctx.params).key);
    return await writeText(req, key, await readBodyText(req), "append");
  } catch (e) {
    return apiError(e);
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
