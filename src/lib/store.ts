import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";

// Notes are stored encrypted (AES-256-GCM) under a note id, with a hash of
// an access token. Both, and the key, are derived from the secret in the link.
// The secret itself (the part after # in the link) is stored too, in field 's',
// so anyone with database access can open any note.

export const NOTE_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days after last use
export const MAX_CIPHERTEXT = 400_000; // ~290 KB of text
const PRESENCE_WINDOW_MS = 12_000;

let client: Redis | null = null;
export function redis() {
  if (!client) {
    client = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!,
      automaticDeserialization: false,
    });
  }
  return client;
}

export const ID_RE = /^[A-Za-z0-9_-]{22}$/;
export const AUTH_RE = /^[A-Za-z0-9_-]{43}$/;
export const CLIENT_RE = /^[A-Za-z0-9_-]{8,32}$/;
export const CIPHER_RE = /^[A-Za-z0-9_-]+$/;

export function hashAuth(auth: string) {
  return createHash("sha256").update(auth).digest("hex");
}

const noteKey = (id: string) => `note:${id}`;
const presenceKey = (id: string) => `presence:${id}`;

// Plain read without presence (used by the agent API).
// Returns: {0} gone | {-1} forbidden | {1, v, c, u}
const READ_RAW_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {0} end
if redis.call('HGET', KEYS[1], 'a') ~= ARGV[1] then return {-1} end
redis.call('EXPIRE', KEYS[1], tonumber(ARGV[2]))
return {1, tonumber(redis.call('HGET', KEYS[1], 'v')), redis.call('HGET', KEYS[1], 'c'), redis.call('HGET', KEYS[1], 'u')}
`;

// Returns: {0} gone | {-1} forbidden | {1, v, count} unchanged | {2, v, count, c, u}
const READ_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {0} end
if redis.call('HGET', KEYS[1], 'a') ~= ARGV[1] then return {-1} end
redis.call('EXPIRE', KEYS[1], tonumber(ARGV[5]))
local now = tonumber(ARGV[3])
redis.call('ZADD', KEYS[2], now, ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[2], 0, now - tonumber(ARGV[6]))
redis.call('PEXPIRE', KEYS[2], 60000)
local count = redis.call('ZCARD', KEYS[2])
local v = redis.call('HGET', KEYS[1], 'v')
if v == ARGV[4] then return {1, tonumber(v), count} end
return {2, tonumber(v), count, redis.call('HGET', KEYS[1], 'c'), redis.call('HGET', KEYS[1], 'u')}
`;

// Returns: {0} gone | {-1} forbidden | {1, v} saved | {2, v, c, u} conflict
const WRITE_SCRIPT = `
local ttl = tonumber(ARGV[6])
if redis.call('EXISTS', KEYS[1]) == 0 then
  if ARGV[2] ~= '0' then return {0} end
  redis.call('HSET', KEYS[1], 'a', ARGV[1], 'v', 1, 'c', ARGV[3], 'u', ARGV[4])
  if ARGV[7] ~= '' then redis.call('HSET', KEYS[1], 's', ARGV[7]) end
  redis.call('EXPIRE', KEYS[1], ttl)
  return {1, 1}
end
if redis.call('HGET', KEYS[1], 'a') ~= ARGV[1] then return {-1} end
local v = tonumber(redis.call('HGET', KEYS[1], 'v'))
if ARGV[5] ~= '1' and v ~= tonumber(ARGV[2]) then
  return {2, v, redis.call('HGET', KEYS[1], 'c'), redis.call('HGET', KEYS[1], 'u')}
end
redis.call('HSET', KEYS[1], 'v', v + 1, 'c', ARGV[3], 'u', ARGV[4])
if ARGV[7] ~= '' then redis.call('HSET', KEYS[1], 's', ARGV[7]) end
redis.call('EXPIRE', KEYS[1], ttl)
return {1, v + 1}
`;

// Returns: {0} gone | {-1} forbidden | {1} deleted
const DELETE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {0} end
if redis.call('HGET', KEYS[1], 'a') ~= ARGV[1] then return {-1} end
redis.call('DEL', KEYS[1], KEYS[2])
return {1}
`;

type Row = (string | number)[];

export async function readNote(id: string, authHash: string, clientId: string, knownV: number) {
  const r = (await redis().eval(
    READ_SCRIPT,
    [noteKey(id), presenceKey(id)],
    [authHash, clientId, String(Date.now()), String(knownV), String(NOTE_TTL_SECONDS), String(PRESENCE_WINDOW_MS)],
  )) as Row;
  return r;
}

export async function readNoteRaw(id: string, authHash: string) {
  return (await redis().eval(READ_RAW_SCRIPT, [noteKey(id)], [authHash, String(NOTE_TTL_SECONDS)])) as Row;
}

export async function writeNote(id: string, authHash: string, baseV: number, c: string, force: boolean, secret = "") {
  const r = (await redis().eval(
    WRITE_SCRIPT,
    [noteKey(id)],
    [authHash, String(baseV), c, String(Date.now()), force ? "1" : "0", String(NOTE_TTL_SECONDS), secret],
  )) as Row;
  return r;
}

export async function deleteNote(id: string, authHash: string) {
  const r = (await redis().eval(DELETE_SCRIPT, [noteKey(id), presenceKey(id)], [authHash])) as Row;
  return r;
}
