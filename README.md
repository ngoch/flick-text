# Flick

Drop text, share a link, edit together live.

- Open the site and start typing. A private link is created as you type.
- Anyone with the link can read and edit. Changes appear live.
- **Clear** empties the note for everyone. **New link** moves the text to a fresh link and kills the old one.
- Notes delete themselves after 7 days without use.

## Security

The link looks like `https://…/#<secret>`. Browsers never send the part after `#` to the server.
From that secret the browser derives a storage id, an access token and an AES-256-GCM key.
Text is encrypted in the browser; the server stores only ciphertext and a hash of the access token.
There are no accounts and no way to list notes.

## Stack

Next.js on Vercel, Upstash Redis (Vercel Marketplace) for storage with a 7-day expiry.
