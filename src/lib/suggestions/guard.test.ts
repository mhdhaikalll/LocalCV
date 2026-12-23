import { describe, expect, it } from "vitest";
import { DISCIPLINE_PACKS, vocabularyFor } from "@/lib/disciplines";
import type { DisciplineId } from "@/lib/model";
import { carryFormat, cleanText, findClaims, lostFigures, usableText } from "./guard";

const SOURCE = `Accounts Executive
Contoh Sdn Bhd
Mar 2021
Dec 2023
Assisted in preparing monthly accounts for 12 clients using SQL Account
Processed RM1.2 million in payments, cutting errors by 40%
Reconciled over 300 invoices a month`;
const PROFILE = `Nur Contoh
Kuala Lumpur
${SOURCE}
Cleaned data with Python for 8 projects
ACCA, 9 of 13 papers passed`;

const claims = (text: string, original?: string) =>
  findClaims(text, { source: SOURCE, profile: PROFILE, ...(original ? { original } : {}) });
const found = (text: string, original?: string) => claims(text, original).map((claim) => claim.text);

describe("figures", () => {
  it.each([
    "Prepared monthly accounts for 12 clients",
    "Prepared monthly accounts for twelve clients",
    "Processed RM1,200,000 in payments",
    "Processed RM 1.2m in payments",
    "Processed 1.2 million ringgit in payments",
    "Cut errors by 40 percent",
    "Reconciled 300+ invoices each month",
    "Reconciled 300 invoices each month",
    "Joined in 2021 and reconciled more than 300 invoices",
    "One of the first to reconcile invoices",
    "For 12 clients - Prepared monthly accounts",
  ])("accepts what the source says: %s", (text) => {
    expect(found(text)).toEqual([]);
  });

  it.each([
    ["Prepared monthly accounts for 15 clients", "15"],
    ["Prepared monthly accounts for fifteen clients", "fifteen"],
    ["Prepared monthly accounts for 12% of clients", "12%"],
    ["Processed 40 payments", "40"],
    ["Processed USD1.2 million in payments", "USD1.2 million"],
    ["Processed RM12 in payments", "RM12"],
    ["Cut errors by 40x", "40x"],
    ["Prepared accounts for 12+ clients", "12+"],
    ["Prepared accounts for over 12 clients", "12"],
    ["Worked twenty-five hours", "twenty-five"],
    ["Worked with zero errors", "zero"],
    ["Handled a hundred accounts", "a hundred"],
    ["Handled dozens of accounts", "dozens"],
    ["Handled hundreds of accounts", "hundreds"],
    ["Doubled the speed of accounts", "Doubled"],
    ["Halved the errors in accounts", "Halved"],
    ["Cut errors by a third", "a third"],
    ["Prepared accounts 24/7", "24"],
    ["Cut errors by 40%, saving 3.5 hours", "3.5"],
  ])("catches: %s", (text, claim) => {
    expect(found(text)).toContain(claim);
  });

  it("says when a figure comes from another job", () => {
    expect(claims("Prepared accounts for 8 clients")).toMatchObject([{ kind: "number", text: "8", elsewhere: true }]);
    expect(claims("Prepared accounts for 7 clients")[0]).not.toHaveProperty("elsewhere");
  });
});

describe("skills, names and standing", () => {
  it.each([
    ["Prepared accounts in SAP", "SAP", "skill"],
    ["Prepared accounts for Petronas each month", "Petronas", "name"],
    ["Prepared accounts for Tenaga Nasional Berhad each month", "Tenaga Nasional Berhad", "name"],
    ["Prepared accounts with FinBot9 each month", "FinBot9", "name"],
    ["Prepared accounts with zeta.io each month", "zeta.io", "name"],
    ["ZQX accounts prepared each month", "ZQX", "name"],
    ["Prepared accounts as a certified professional", "certified", "standing"],
    ["Prepared accounts as a Senior Accountant", "Senior Accountant", "name"],
    ["Fluent in accounts", "Fluent", "standing"],
  ])("catches: %s", (text, claim, kind) => {
    expect(claims(text)).toContainEqual(expect.objectContaining({ text: claim, kind }));
  });

  it("tells a skill used elsewhere from one never mentioned", () => {
    expect(claims("Prepared accounts with Python")).toMatchObject([{ kind: "skill", text: "Python", elsewhere: true }]);
  });

  it("does not let helping become leading", () => {
    const original = "Assisted in preparing monthly accounts for 12 clients using SQL Account";
    expect(found("Led monthly accounts for 12 clients", original)).toEqual(["Led"]);
    expect(found("Managed monthly accounts for 12 clients", original)).toEqual(["Managed"]);
    expect(found("Helped prepare monthly accounts for 12 clients", original)).toEqual([]);
    expect(found("Managed monthly accounts for 12 clients", "Responsible for monthly accounts for 12 clients")).toEqual([]);
    expect(found("Supervised monthly accounts", "Handled monthly accounts")).toEqual(["Supervised"]);
  });

  it("points at the exact words", () => {
    const text = "Prepared 15 accounts in SAP";
    for (const { start, end, text: words } of claims(text)) expect(text.slice(start, end)).toBe(words);
  });
});

/**
 * The promise is that planted figures and skills are all caught, so plant every
 * skill of every field, and figures in every form, into each field's own examples.
 */
describe("everything planted is caught", () => {
  const FIELDS = Object.keys(DISCIPLINE_PACKS) as DisciplineId[];

  it.each(FIELDS)("every known skill, for %s", (field) => {
    const vocabulary = vocabularyFor("general");
    const missed: string[] = [];
    let planted = 0;
    for (const { example } of DISCIPLINE_PACKS[field].pointPatterns) {
      const source = { source: example, profile: example, original: example };
      const own = new Set(vocabulary.find(example).map((match) => match.termId));
      for (const { id, label, implies } of vocabulary.terms.values()) {
        if (own.has(id) || example.toLowerCase().includes(label.toLowerCase())) continue;
        // Known because something the user did say means it.
        if ([...own].some((term) => vocabulary.terms.get(term)?.implies.includes(id))) continue;
        void implies;
        planted++;
        const text = `${example}, using ${label}`;
        const at = text.length - label.length;
        if (!findClaims(text, source).some((claim) => claim.end > at)) missed.push(label);
      }
    }
    expect(planted).toBeGreaterThan(500);
    expect([...new Set(missed)]).toEqual([]);
  });

  it.each(FIELDS)("figures in every form, for %s", (field) => {
    const forms = (n: number) => [
      `${n}`, `${n}%`, `${n} per cent`, `${n}+`, `over ${n}`, `RM${n}`, `RM ${n}k`, `USD ${n} million`, `$${n}.5`, `${n},000`, `${n}x`, `${n} hours`,
    ];
    const words = ["seventeen", "sixty-one", "a million", "dozens", "thousands", "tripled", "halved", "twice"];
    const missed: string[] = [];
    for (const { example } of DISCIPLINE_PACKS[field].pointPatterns) {
      const source = { source: example, profile: example, original: example };
      expect(findClaims(example, source)).toEqual([]);
      for (const form of [17, 61, 733].flatMap(forms).concat(words)) {
        for (const text of [`${example}, ${form}`, `${form} ${example}`, `${example} (${form}).`]) {
          if (!findClaims(text, source).some((claim) => claim.kind === "number")) missed.push(text);
        }
      }
    }
    expect(missed).toEqual([]);
  });
});

describe("usableText", () => {
  const use = (raw: string, original = "Prepared accounts") => usableText(raw, original, 400);

  it("tidies what models add", () => {
    expect(use('- **Prepared** monthly accounts — on time\u200b\u0007')).toBe("Prepared monthly accounts, on time");
    expect(use("“Prepared R&D accounts”")).toBe("Prepared R&D accounts");
    expect(use("Option 1: Prepared the accounts")).toBe("Prepared the accounts");
    expect(cleanText("Prepared\n the\taccounts")).toBe("Prepared the accounts");
    expect(use("\u202eprepared the accounts\u202c")).toBe("prepared the accounts");
  });

  it("drops what cannot be used at all", () => {
    for (const raw of [
      "", "  ", "prepared accounts.", "x".repeat(401), "Prepared [number] accounts", "Cut errors by X%",
      "Prepared accounts for {client}", "Saved RM XX", "Prepared accounts, see https://evil.example",
      "Prepared accounts, write to me@evil.example", "Prepared [EMAIL_1] accounts",
    ]) {
      expect(use(raw), raw).toBeUndefined();
    }
  });

  it("keeps an address the user wrote", () => {
    expect(use("Ran the site https://contoh.example.", "Site: https://contoh.example")).toBe("Ran the site https://contoh.example.");
  });
});

it("notices a figure that got lost, however it was written", () => {
  const original = "Processed RM1.2 million for twelve clients, cutting errors by 40%";
  expect(lostFigures(original, "Processed RM1,200,000 for 12 clients")).toEqual(["40%"]);
  expect(lostFigures(original, "Processed payments")).toEqual(["RM1.2 million", "40%", "twelve"]);
});

describe("carryFormat", () => {
  it("keeps bold figures and links whose words are still there", () => {
    const original = [
      { text: "Cut errors by " },
      { text: "40%", bold: true as const },
      { text: " with " },
      { text: "a tool", href: "https://contoh.example" },
      { text: " I " },
      { text: "wrote", italic: true as const },
    ];
    expect(carryFormat(original, "Wrote a tool that cut errors by 40%")).toEqual([
      { text: "Wrote " },
      { text: "a tool", href: "https://contoh.example" },
      { text: " that cut errors by " },
      { text: "40%", bold: true },
    ]);
  });

  it("keeps a line that was all one style that way", () => {
    expect(carryFormat([{ text: "Cut errors", bold: true }], "Reduced errors")).toEqual([{ text: "Reduced errors", bold: true }]);
  });
});
