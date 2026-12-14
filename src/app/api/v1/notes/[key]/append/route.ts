import { CORS, apiError, parseKey, rateLimit, readBodyText, writeText } from "@/lib/agent";

/** POST /api/v1/notes/{key}/append — add text to the end (on a new line). */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/notes/[key]/append">) {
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
