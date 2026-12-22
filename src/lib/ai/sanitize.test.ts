import { describe, expect, it } from "vitest";
import { sanitizeAiText } from "./sanitize";

describe("sanitizeAiText", () => {
  it("leaves ordinary resume punctuation exactly as written", () => {
    for (const text of [
      "Led R&D across 3 sites",
      "Cut p95 latency to <200ms",
      "Grew revenue > 40%",
      "Analysed data: sales, stock and returns",
      "C++ & C#",
    ]) {
      expect(sanitizeAiText(text)).toBe(text);
    }
  });

  it("strips control characters but keeps newlines and tabs", () => {
    expect(sanitizeAiText("a\x00b\x1Bc\x7Fd\ne\tf")).toBe("abcd\ne\tf");
  });
});
