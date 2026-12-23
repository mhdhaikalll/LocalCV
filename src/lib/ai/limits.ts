import { createHmac } from "node:crypto";
import { envValue } from "./provider";

/**
 * Who may ask, and how often (V5 in vuln.md). Counts are shared between servers
 * when KV_REST_API_URL and KV_REST_API_TOKEN point at Vercel KV or Upstash.
 * Without them each server counts for itself, which is a best effort only.
 */

export type LimitResult = { ok: true } | { ok: false; retryAfter: number };

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const DAY_MS = 86_400_000;

interface KvEnv {
  url: string;
  token: string;
}

function getKvEnv(): KvEnv | null {
  const url = envValue("KV_REST_API_URL");
  const token = envValue("KV_REST_API_TOKEN");
  return url && token ? { url, token } : null;
}

/** Runs commands together. Null when the service cannot be used. */
async function kvPipeline(kv: KvEnv, commands: string[][]): Promise<{ result?: unknown }[] | null> {
  try {
    // Batches are only accepted at `/pipeline`; the root URL takes one command.
    const response = await fetch(`${kv.url.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${kv.token}` },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3_000),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** An address says who someone is, so only a keyed hash of it is stored. */
const visitorKey = (kv: KvEnv, ip: string) =>
  createHmac("sha256", kv.token).update(ip).digest("base64url").slice(0, 22);

// ---- Per minute ----

const buckets = new Map<string, number[]>();

function checkRateLimitMemory(ip: string): LimitResult {
  const now = Date.now();
  const list = (buckets.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_REQUESTS) {
    buckets.set(ip, list);
    return { ok: false, retryAfter: Math.max(1, Math.ceil((list[0] + WINDOW_MS - now) / 1000)) };
  }
  list.push(now);
  buckets.set(ip, list);
  if (buckets.size > 10_000) {
    // Prevent unbounded growth from spoofed IPs.
    for (const [key, times] of buckets) {
      if (times.every((t) => now - t >= WINDOW_MS)) buckets.delete(key);
    }
  }
  return { ok: true };
}

/** A sliding minute, kept as a sorted set of times. */
async function checkRateLimitKv(kv: KvEnv, ip: string): Promise<LimitResult | null> {
  const now = Date.now();
  const key = `rm:rl:${visitorKey(kv, ip)}`;
  const data = await kvPipeline(kv, [
    ["ZREMRANGEBYSCORE", key, "0", String(now - WINDOW_MS)],
    ["ZADD", key, "NX", String(now), `${now}:${Math.random().toString(36).slice(2, 8)}`],
    ["ZCARD", key],
    ["PEXPIRE", key, String(WINDOW_MS * 2)],
  ]);
  const count = data?.[2]?.result;
  if (typeof count !== "number") return null;
  return count > MAX_REQUESTS ? { ok: false, retryAfter: WINDOW_MS / 1000 } : { ok: true };
}

export async function checkRateLimit(ip: string): Promise<LimitResult> {
  const kv = getKvEnv();
  return (kv && (await checkRateLimitKv(kv, ip))) || checkRateLimitMemory(ip);
}

// ---- Per day ----

const DEFAULT_PER_VISITOR = 40;
const DEFAULT_TOTAL = 1_000;

function limitFrom(name: string, fallback: number): number {
  const value = Number(envValue(name) ?? NaN);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

let today = { day: 0, counts: new Map<string, number>() };

function countMemory(day: number, key: string): number {
  if (today.day !== day) today = { day, counts: new Map() };
  const count = (today.counts.get(key) ?? 0) + 1;
  today.counts.set(key, count);
  return count;
}

async function count(kv: KvEnv | null, day: number, key: string): Promise<number> {
  if (kv) {
    const name = `rm:day:${day}:${key}`;
    const data = await kvPipeline(kv, [
      ["INCR", name],
      ["EXPIRE", name, String((2 * DAY_MS) / 1000)],
    ]);
    const result = data?.[0]?.result;
    if (typeof result === "number") return result;
  }
  return countMemory(day, key);
}

/**
 * Counts one paid request against the visitor and then the whole site. Someone
 * past their own limit does not use up everyone else's.
 */
export async function takeDailyRequest(ip: string): Promise<LimitResult> {
  const kv = getKvEnv();
  const now = Date.now();
  const day = Math.floor(now / DAY_MS);
  const over: LimitResult = { ok: false, retryAfter: Math.ceil(((day + 1) * DAY_MS - now) / 1000) };
  const visitor = kv ? visitorKey(kv, ip) : ip;
  if ((await count(kv, day, visitor)) > limitFrom("AI_DAILY_LIMIT", DEFAULT_PER_VISITOR)) return over;
  if ((await count(kv, day, "all")) > limitFrom("AI_DAILY_TOTAL", DEFAULT_TOTAL)) return over;
  return { ok: true };
}

/**
 * Derive the client IP. On serverless platforms the platform injects the
 * connecting IP as the FIRST x-forwarded-for entry; entries after it can be
 * client-supplied.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}
