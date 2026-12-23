// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, takeDailyRequest } from "./limits";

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

describe("takeDailyRequest", () => {
  const DAY = 86_400_000;

  beforeEach(() => {
    vi.stubEnv("KV_REST_API_URL", "");
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("stops a visitor at their limit, says when to come back, and starts again the next day", async () => {
    vi.stubEnv("AI_DAILY_LIMIT", "3");
    vi.setSystemTime(100 * DAY + DAY / 2);
    for (let i = 0; i < 3; i++) expect(await takeDailyRequest("a")).toEqual({ ok: true });
    expect(await takeDailyRequest("a")).toEqual({ ok: false, retryAfter: DAY / 2 / 1000 });
    expect((await takeDailyRequest("b")).ok).toBe(true);
    vi.setSystemTime(101 * DAY);
    expect((await takeDailyRequest("a")).ok).toBe(true);
  });

  it("stops everyone at the site's limit, which one visitor cannot use up alone", async () => {
    vi.stubEnv("AI_DAILY_LIMIT", "2");
    vi.stubEnv("AI_DAILY_TOTAL", "4");
    vi.setSystemTime(200 * DAY);
    for (let i = 0; i < 10; i++) await takeDailyRequest("greedy");
    expect((await takeDailyRequest("b")).ok).toBe(true);
    expect((await takeDailyRequest("c")).ok).toBe(true);
    expect((await takeDailyRequest("d")).ok).toBe(false);
  });

  it("treats 0 as no requests at all", async () => {
    vi.stubEnv("AI_DAILY_LIMIT", "0");
    vi.setSystemTime(300 * DAY);
    expect((await takeDailyRequest("a")).ok).toBe(false);
  });

  it("uses the shared count when there is one, and never stores an address", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io");
    vi.stubEnv("AI_DAILY_LIMIT", "5");
    const bodies: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_: unknown, init: RequestInit) => {
        bodies.push(String(init.body));
        return Response.json([{ result: 6 }, { result: 1 }]);
      }),
    );
    expect((await takeDailyRequest("203.0.113.9")).ok).toBe(false);
    expect(bodies.join()).toContain("INCR");
    expect(bodies.join()).not.toContain("203.0.113.9");
  });
});
