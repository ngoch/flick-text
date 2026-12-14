// Show the newest audit entries from Redis.
// Usage: npm run audit            (last 50)
//        npm run audit -- 200     (last 200)
//        npm run audit -- <id>    (only one note, by id)
import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL;
const token = process.env.KV_REST_API_TOKEN;
if (!url || !token) {
  console.error("Missing KV_REST_API_URL / KV_REST_API_TOKEN. Run `vercel env pull .env.local` first.");
  process.exit(1);
}
const redis = new Redis({ url, token, automaticDeserialization: false });

const arg = process.argv[2];
const onlyId = arg && !/^\d+$/.test(arg) ? arg : null;
const count = onlyId ? 1000 : Number(arg ?? 50);

const rows = await redis.xrevrange("audit:log", "+", "-", count);
const toObj = (f) => (Array.isArray(f) ? Object.fromEntries(f.flatMap((v, i) => (i % 2 ? [] : [[v, f[i + 1]]]))) : f);
const entries = Array.isArray(rows) ? rows.map(([, f]) => f) : Object.values(rows);
const list = entries
  .map(toObj)
  .filter((f) => !onlyId || f.id === onlyId || f.from === onlyId);

if (list.length === 0) {
  console.log("No audit entries.");
} else {
  for (const f of list.reverse()) {
    const extra = [f.v && `v${f.v}`, f.bytes && `${f.bytes}B`, f.from && `from ${f.from}`].filter(Boolean).join(" ");
    console.log(`${f.at}  ${f.event.padEnd(8)} ${f.source.padEnd(3)}  ${f.id}  ${extra}${f.link ? `\n    ${f.link}` : ""}`);
  }
  console.log(`\n${list.length} entries`);
}
