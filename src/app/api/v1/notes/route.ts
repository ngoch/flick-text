import { ApiError, CORS, apiError, apiJson, createNote, rateLimit, readBodyText } from "@/lib/agent";
import { agentGuide } from "@/lib/agent-guide";
import { originOf } from "@/lib/audit";

/** POST /api/v1/notes — create a note from text, get back its link. */
export async function POST(req: Request) {
  try {
    await rateLimit(req, "create", 30);
    const text = await readBodyText(req);
    if (text.trim() === "") throw new ApiError(400, "empty", "Send some text to put in the note.");
    return apiJson(await createNote(req, text), 201);
  } catch (e) {
    return apiError(e);
  }
}

/** GET /api/v1/notes — instructions. */
export async function GET(req: Request) {
  return new Response(agentGuide(originOf(req)), {
    headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
