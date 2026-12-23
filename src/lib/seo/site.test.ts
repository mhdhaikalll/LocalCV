import { afterEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "./site";

describe("the site address", () => {
  it.each([
    [undefined, "http://localhost:3000"],
    ["", "http://localhost:3000"],
    ["  ", "http://localhost:3000"],
    ["https://", "http://localhost:3000"],
    ["not a domain", "http://localhost:3000"],
    ["resume.example", "https://resume.example"],
    ["resume.example/", "https://resume.example"],
    ["localhost:3000", "http://localhost:3000"],
    ["https://resume.example/", "https://resume.example"],
    ["http://127.0.0.1:4000", "http://127.0.0.1:4000"],
  ])("%j becomes %s", (setting, address) => {
    expect(siteUrl(setting)).toBe(address);
  });
});

describe("SITE_URL", () => {
  const load = async (own: string, vercel: string) => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", own);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", vercel);
    return (await import("./site")).SITE_URL;
  };
  afterEach(() => vi.unstubAllEnvs());

  it("falls back to the domain Vercel gives, so a live site never calls itself localhost", async () => {
    expect(await load("", "resume.example.com")).toBe("https://resume.example.com");
    expect(await load("  ", "resume.example.com")).toBe("https://resume.example.com");
    expect(await load("https://own.example.com", "resume.example.com")).toBe("https://own.example.com");
    expect(await load("", "")).toBe("http://localhost:3000");
  });
});
