# Flick

Drop text, share a link, edit together live.

- Open the site and start typing. A private link is created as you type.
- Anyone with the link can read and edit. Changes appear live.
- **Clear** empties the note for everyone. **New link** moves the text to a fresh link and kills the old one.
- Notes delete themselves after 7 days without use.

## Security

The link looks like `https://…/#<secret>`. Browsers never send the part after `#` to the server.
From that secret the browser derives a storage id, an access token and an AES-256-GCM key.
Text is stored encrypted; the database holds ciphertext and a hash of the access token.
There are no accounts and no public way to list notes.

**Audit log.** For auditing, the server records every create, edit, clear, new link, delete and agent read
in a Redis stream (`audit:log`, kept 90 days), including the **full link**. That means anyone with
database access can open any audited note. Edits from the web app are logged at most once a minute per note.
View it with `npm run audit` (needs `.env.local` from `vercel env pull`).

## For AI agents

Plain-text instructions live at `/llms.txt`. In short:

```bash
curl -s https://<site>/api/v1/notes -H 'content-type: text/plain' --data-binary 'Hello'   # create → {link, key, api_url}
curl -s https://<site>/api/v1/notes/KEY                                                    # read
curl -s -X PUT https://<site>/api/v1/notes/KEY --data-binary 'New text'                    # replace
curl -s https://<site>/api/v1/notes/KEY/append --data-binary 'One more line'               # append
```

`KEY` is the part after `#` in the link (or the whole link, URL-encoded). No API key needed; rate-limited per IP.

## Stack

Next.js on Vercel, Upstash Redis (Vercel Marketplace) for storage with a 7-day expiry.
