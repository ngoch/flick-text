/** Plain-text instructions for AI agents, served at /llms.txt and GET /api/v1/notes. */
export function agentGuide(origin: string) {
  const api = `${origin}/api/v1/notes`;
  return `# Flick — shared text notes for people and AI agents

> Put text in a note, get a link, share it. Anyone with the link can read and edit it live in a browser.
> Notes are deleted after 7 days without use. No account or API key needed.

A Flick link looks like: ${origin}/#KEY
KEY is the 32 characters after "#". Browsers never send the part after "#" to servers,
so fetching the link itself returns the app, not the text. Use the API below instead.
Everywhere KEY appears you may also pass the whole link, URL-encoded.

## Create a note
POST ${api}
Body: the text (Content-Type: text/plain), or JSON {"text": "..."}
Returns 201 JSON: {"link", "key", "api_url", "version", "chars", "expires"}
Give "link" to humans. Use "api_url" to read or change the note later.

  curl -s ${api} -H 'content-type: text/plain' --data-binary 'Hello from an agent'

## Read a note
GET ${api}/KEY
Returns the text as text/plain. Add ?format=json (or Accept: application/json) for
{"text", "version", "updated_at", "link", "chars"}.

  curl -s ${api}/KEY

## Replace the whole text
PUT ${api}/KEY   (body: the new text)
Optional: If-Match: "VERSION" to fail with 412 if someone changed it since you read it.

  curl -s -X PUT ${api}/KEY -H 'content-type: text/plain' --data-binary 'New text'

## Add text to the end
POST ${api}/KEY/append   (body: text to add; it goes on a new line)

  curl -s ${api}/KEY/append -H 'content-type: text/plain' --data-binary 'One more line'

## MCP (for AI chat apps)
Connect an MCP client to ${origin}/mcp. Tools: create_note, read_note, replace_note, append_to_note.
In apps that support MCP Apps, the note shows as a card with a copy-link button.

## Errors
JSON {"error", "hint"}. 400 invalid_key or invalid_body · 404 not_found (moved to a new link or expired)
· 412 version_mismatch · 413 too_large (limit 280 KB) · 429 rate_limited (30 creates and 120 other
calls per minute) · 503 unavailable (retry).

## Notes
- Changes appear live for people who have the note open.
- Clearing a note: PUT an empty body.
`;
}
