import { createMcpHandler } from "@modelcontextprotocol/server";
import { CORS, rateLimit } from "@/lib/agent";
import { createFlickServer } from "@/mcp/server";

/** The Flick MCP server (with inline note card) for AI chat apps. Connect to https://<site>/mcp */

const MCP_CORS = {
  ...CORS,
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

function withCors(res: Response) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(MCP_CORS)) headers.set(k, v);
  headers.set("Cache-Control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function handle(req: Request) {
  if (req.method === "POST") {
    try {
      await rateLimit(req, "mcp", 240);
    } catch {
      return withCors(Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "Rate limited. Wait a minute and retry." }, id: null }, { status: 429 }));
    }
  }
  const handler = createMcpHandler(() => createFlickServer(req));
  return withCors(await handler.fetch(req));
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: MCP_CORS });
}
