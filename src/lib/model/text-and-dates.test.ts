import { describe, expect, it } from "vitest";
import { dateNeedsReview, formatDate, parseDate, parseDateRange } from "./dates";
import { normalizeRichText, sameRichText, toPlain } from "./rich-text";

describe("rich text", () => {
  it("joins equal neighbours and drops empty runs without changing the text", () => {
    const text = [{ text: "Led " }, { text: "" }, { text: "R&D", bold: true as const }, { text: " work", bold: true as const }];
    expect(normalizeRichText(text)).toEqual([{ text: "Led " }, { text: "R&D work", bold: true }]);
    expect(toPlain(normalizeRichText(text))).toBe("Led R&D work");
  });

  it("keeps the words of an unsafe link but not the link", () => {
    expect(normalizeRichText([{ text: "click", href: "javascript:alert(1)" }])).toEqual([{ text: "click" }]);
    expect(normalizeRichText([{ text: "site", href: "https://a.com" }])).toEqual([
      { text: "site", href: "https://a.com" },
    ]);
  });

  it("compares by appearance", () => {
    expect(sameRichText([{ text: "ab" }], [{ text: "a" }, { text: "b" }])).toBe(true);
    expect(sameRichText([{ text: "ab" }], [{ text: "ab", bold: true }])).toBe(false);
  });
});

describe("dates", () => {
  it.each([
    ["2021", 2021, undefined],
    ["2021-06", 2021, 6],
    ["06/2021", 2021, 6],
    ["Mar 2021", 2021, 3],
    ["Sept. 2020", 2020, 9],
    ["December 2019", 2019, 12],
    ["Ogos 2022", 2022, 8],
    [" Disember 2022 ", 2022, 12],
  ])("understands %s", (text, year, month) => {
    expect(parseDate(text)).toEqual({ text, year, ...(month ? { month } : {}) });
  });

  it.each(["Expected mid-2027", "2021-13", "Foo 2021", "soon"])("keeps and flags %s", (text) => {
    const date = parseDate(text);
    expect(date).toEqual({ text });
    expect(dateNeedsReview(date)).toBe(true);
    expect(formatDate(date, "month-year")).toBe(text);
  });

  it("formats what it understood and falls back to the typed text", () => {
    const date = parseDate("2021-06");
    expect(formatDate(date, "as-typed")).toBe("2021-06");
    expect(formatDate(date, "month-year")).toBe("Jun 2021");
    expect(formatDate(date, "numeric")).toBe("06/2021");
    expect(formatDate(date, "year")).toBe("2021");
    expect(formatDate(parseDate("2021"), "month-year")).toBe("2021");
  });

  it("splits a range only when both halves are understood", () => {
    expect(parseDateRange("2023 – 2024")).toMatchObject({ start: { year: 2023 }, end: { year: 2024 } });
    expect(parseDateRange("Mar 2023 - Present")).toMatchObject({ start: { month: 3 }, current: true });
    expect(parseDateRange("2021-06")).toBeNull();
    expect(parseDateRange("2023 – later")).toBeNull();
    expect(parseDateRange("2020")).toBeNull();
  });
});
