import { agentGuide } from "@/lib/agent-guide";
import { originOf } from "@/lib/audit";

export function GET(req: Request) {
  return new Response(agentGuide(originOf(req)), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" },
  });
}
