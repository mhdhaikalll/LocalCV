import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit } from "./server";

/**
 * Stands in for Upstash: command batches are only understood at `/pipeline`.
 * Anything else is rejected, as the real service does.
 */
function mockUpstash(count: number) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (url.pathname !== "/pipeline") {
      return Response.json({ error: "ERR failed to parse command" }, { status: 400 });
    }
    return Response.json([{ result: 0 }, { result: 1 }, { result: count }, { result: 1 }]);
  });
}

beforeEach(() => {
  vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io");
  vi.stubEnv("KV_REST_API_TOKEN", "test-token");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("checkRateLimit with Redis configured", () => {
  it("blocks on the shared count, even on this instance's first request", async () => {
    vi.stubGlobal("fetch", mockUpstash(21));
    expect(await checkRateLimit("203.0.113.1")).toEqual({ ok: false, retryAfter: 60 });
  });

  it("allows a request under the shared limit", async () => {
    vi.stubGlobal("fetch", mockUpstash(20));
    expect((await checkRateLimit("203.0.113.2")).ok).toBe(true);
  });

  it("accepts a configured URL with a trailing slash", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io/");
    vi.stubGlobal("fetch", mockUpstash(21));
    expect((await checkRateLimit("203.0.113.3")).ok).toBe(false);
  });

  it("falls back to the in-memory limiter when Redis is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    for (let i = 0; i < 20; i++) {
      expect((await checkRateLimit("203.0.113.4")).ok).toBe(true);
    }
    expect((await checkRateLimit("203.0.113.4")).ok).toBe(false);
  });
});
