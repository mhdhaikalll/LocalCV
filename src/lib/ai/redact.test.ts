import { describe, expect, it } from "vitest";
import { ContactSchema, type Profile } from "@/lib/model";
import { createRedactor } from "./redact";

const profile: Profile = {
  contact: ContactSchema.parse({
    name: "Aina Sofea binti Rahman",
    headline: "Accountant",
    email: "aina.rahman@example.com",
    phone: "+60 12-345 6789",
    location: "12 Jalan Kenanga, 50450 Kuala Lumpur",
    website: "https://www.ainasofea.my/",
    linkedin: "linkedin.com/in/aina-sofea-r",
    github: "github.com/ainasr",
  }),
  sections: [
    {
      id: "refs",
      role: "references",
      kind: "references",
      title: "References",
      items: [
        { id: "r1", name: "Dr. Tan Wei Ming", role: "Partner", company: "Contoh PLT", email: "wm@contoh.example", phone: "03-2222 3333" },
      ],
    },
  ],
};

describe("createRedactor", () => {
  it.each([
    ["email", "Contact aina.rahman@example.com today", "Contact [EMAIL_1] today"],
    ["another email", "Ran hr-help@firma.com.my inbox", "Ran [EMAIL_1] inbox"],
    ["phone as typed", "Call +60 12-345 6789.", "Call [PHONE_1]."],
    ["phone without the country code", "Call 012-3456789", "Call [PHONE_1]"],
    ["phone with other spacing", "Call (012) 345-6789 now", "Call [PHONE_1] now"],
    ["a recruiter's phone", "WhatsApp 03-7788 9900", "WhatsApp [PHONE_1]"],
    ["an international phone", "Ring +65 6123 4567", "Ring [PHONE_1]"],
    ["IC number", "IC 900101-14-5678", "IC [ID_1]"],
    ["full name in any case", "AINA SOFEA BINTI RAHMAN led it", "[NAME_1] led it"],
    ["first name", "Aina's reports", "[NAME_1]'s reports"],
    ["surname in capitals", "Signed RAHMAN", "Signed [NAME_1]"],
    ["a referee", "Reported to Tan Wei Ming", "Reported to [NAME_1] [NAME_2] [NAME_3]"],
    ["LinkedIn", "See https://www.linkedin.com/in/aina-sofea-r/ for more", "See [LINK_1] for more"],
    ["handle", "Known as ainasr online", "Known as [LINK_1] online"],
    ["website", "Built ainasofea.my alone", "Built [LINK_1] alone"],
    ["any other address", "Docs at notes.example.org/x and https://a.example/b", "Docs at [LINK_1] and [LINK_2]"],
    ["address", "Worked at 12 Jalan Kenanga, 50450 Kuala Lumpur", "Worked at [PLACE_1]"],
    ["street", "Office on 12 Jalan Kenanga", "Office on [PLACE_1]"],
  ])("hides the %s", (_, text, expected) => {
    const redactor = createRedactor(profile);
    expect(redactor.hide(text)).toBe(expected);
    expect(redactor.restore(expected)).toBe(text);
  });

  it("leaves ordinary resume text alone", () => {
    const redactor = createRedactor(profile);
    for (const text of [
      "Cut month-end close from 10 days to 4 for 12 entities, saving RM1,200,000 in 2023",
      "Built APIs with Node.js, ASP.NET/C# and Next.js/React on TCP/IP",
      "Raised accuracy from 0.5% to 0.05% between 2019 - 2023",
      "Closed 1,200 tickets, 95% within 24 hours",
      "Applied MFRS 16 and ISO 9001:2015",
      "Processed 0.8 million rows",
    ]) {
      expect(redactor.hide(text)).toBe(text);
    }
  });

  it("gives the same detail the same token, and keeps unknown tokens", () => {
    const redactor = createRedactor(profile);
    expect(redactor.hide("Aina and Aina")).toBe("[NAME_1] and [NAME_1]");
    expect(redactor.restore("[NAME_1] or [NAME_9]")).toBe("Aina or [NAME_9]");
  });

  it("hides short surnames, but not the everyday words they look like", () => {
    const named = (name: string) => createRedactor({ ...profile, contact: { ...profile.contact, name } });
    expect(named("Ng Li An").hide("Ng led An audit. An error")).toBe("[NAME_1] led An audit. An error");
    expect(named("May Tan").hide("Tan joined in May 2021")).toBe("[NAME_1] joined in May 2021");
  });

  it("works with nothing filled in", () => {
    const redactor = createRedactor({ contact: ContactSchema.parse({}), sections: [] });
    expect(redactor.hide("Prepared accounts for a@b.co")).toBe("Prepared accounts for [EMAIL_1]");
  });

  it("copes with a name full of symbols", () => {
    const odd = { ...profile, contact: { ...profile.contact, name: "S. (Raj) a/l K*mar [Jr.]" } };
    expect(createRedactor(odd).hide("By S. (Raj) a/l K*mar [Jr.] himself")).not.toContain("Raj");
  });
});
