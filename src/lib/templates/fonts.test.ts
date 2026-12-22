import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FONT_STACKS } from "./style-context";

/** Families that ship with operating systems, so nothing has to be downloaded. */
const SYSTEM_FONTS = new Set(["Arial", "Helvetica", "Georgia", "Times", "Calibri"]);

describe("resume fonts", () => {
  it("loads every offered font that is not a system font", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    const loaded = layout.match(/import \{([^}]*)\} from "next\/font\/google"/)?.[1] ?? "";
    const names = loaded.split(",").map((name) => name.trim().replaceAll("_", " "));
    for (const font of Object.keys(FONT_STACKS)) {
      if (!SYSTEM_FONTS.has(font)) expect(names, font).toContain(font);
    }
  });
});
