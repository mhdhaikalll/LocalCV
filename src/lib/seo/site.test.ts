import { describe, expect, it } from "vitest";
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
