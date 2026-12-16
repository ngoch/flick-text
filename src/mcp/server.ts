import { McpServer } from "@modelcontextprotocol/server";
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod/v4";
import { ApiError, MAX_TEXT_BYTES, createNote, parseKey, readNoteData, writeTextData } from "@/lib/agent";
import { VIEW_SCRIPT } from "./view-script.generated";
import { viewHtml } from "./view-html";

/** Flick as an MCP App: AI chat apps can create/read/edit notes and show the note card inline. */

const VIEW_URI = "ui://flick/note.html";
const ui = { ui: { resourceUri: VIEW_URI } };

type Note = { link?: string; text?: string; version?: number; chars?: number; expires?: string };

function ok(note: Note, message: string) {
  return {
    content: [{ type: "text" as const, text: `${message}\n${JSON.stringify(note)}` }],
    structuredContent: note as Record<string, unknown>,
  };
}

function fail(e: unknown) {
  const msg =
    e instanceof ApiError ? `${e.code}: ${e.hint}` : "unavailable: Temporary problem on our side. Retry in a few seconds.";
  if (!(e instanceof ApiError)) console.error("mcp tool failed", e);
  return { isError: true, content: [{ type: "text" as const, text: msg }], structuredContent: { error: msg } };
}

const text = z.string().max(MAX_TEXT_BYTES).describe("The text of the note");
const key = z.string().describe("The note's link (https://…/#KEY) or just its 32-character KEY");

export function createFlickServer(req: Request) {
  const server = new McpServer({ name: "flick", version: "1.0.0" });

  registerAppResource(server, "Flick note", VIEW_URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [
      {
        uri: VIEW_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: viewHtml(VIEW_SCRIPT),
        _meta: { ui: { prefersBorder: false } },
      },
    ],
  }));

  registerAppTool(
    server,
    "create_note",
    {
      title: "Create a Flick note",
      description:
        "Put text in a new Flick note and get back a secret link. Anyone with the link can read and edit the note live in a browser. Notes are deleted after 7 days without use. Give the link to the user.",
      inputSchema: z.object({ text }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      _meta: ui,
    },
    async ({ text }) => {
      try {
        if (text.trim() === "") throw new ApiError(400, "empty", "Send some text to put in the note.");
        const n = await createNote(req, text);
        return ok({ link: n.link, text, version: n.version, chars: n.chars, expires: n.expires }, `Created. Share this link: ${n.link}`);
      } catch (e) {
        return fail(e);
      }
    },
  );

  registerAppTool(
    server,
    "read_note",
    {
      title: "Read a Flick note",
      description: "Read the current text of a Flick note from its link.",
      inputSchema: z.object({ key }),
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: ui,
    },
    async (args) => {
      try {
        const n = await readNoteData(req, parseKey(args.key));
        return ok(n, `Note text (version ${n.version}):\n${n.text}`);
      } catch (e) {
        return fail(e);
      }
    },
  );

  registerAppTool(
    server,
    "replace_note",
    {
      title: "Replace a Flick note's text",
      description: "Replace the whole text of a Flick note. Use an empty string to clear it. This overwrites what is there.",
      inputSchema: z.object({ key, text: text.describe("The new text; replaces everything") }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      _meta: ui,
    },
    async (args) => {
      try {
        const n = await writeTextData(req, parseKey(args.key), args.text, "replace");
        return ok(n, `Replaced. Link: ${n.link}`);
      } catch (e) {
        return fail(e);
      }
    },
  );

  registerAppTool(
    server,
    "append_to_note",
    {
      title: "Add text to a Flick note",
      description: "Add text to the end of a Flick note, on a new line. Keeps what is already there.",
      inputSchema: z.object({ key, text: text.describe("The text to add") }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      _meta: ui,
    },
    async (args) => {
      try {
        const n = await writeTextData(req, parseKey(args.key), args.text, "append");
        return ok(n, `Added. Link: ${n.link}`);
      } catch (e) {
        return fail(e);
      }
    },
  );

  return server;
}
