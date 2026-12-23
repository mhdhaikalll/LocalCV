import { describe, expect, it } from "vitest";
import { buildExample } from "@/lib/examples";
import * as model from "@/lib/model";
import type { DisciplineId, Workspace } from "@/lib/model";
import { createEmptyCoverLetter } from "@/lib/schema/cover-letter";
import { applySuggestion, isSettled } from "@/lib/suggestions";
import { build, inputFor, type ResumeSpec } from "@/lib/suggestions/build.fixture";
import {
  prepareLetter,
  preparePoint,
  prepareQuestions,
  prepareReview,
  prepareSummary,
  prepareTailoring,
  type AnyRequest,
} from "./prepare";
import { AiRequestSchema } from "./tasks";

const CONTACT = {
  name: "Aina Sofea binti Rahman",
  headline: "Accountant",
  email: "aina.rahman@private.example",
  phone: "+60 12-345 6789",
  location: "12 Jalan Kenanga, 50450 Kuala Lumpur",
  website: "https://ainasofea.my",
  linkedin: "linkedin.com/in/aina-sofea-r",
  github: "github.com/ainasr",
};
/** All of it, the ways people type it into a point. */
const PLANTED =
  "by Aina Sofea binti Rahman (AINA RAHMAN), aina.rahman@private.example, 012-3456789, +60 12 345 6789, https://www.linkedin.com/in/aina-sofea-r, github.com/ainasr/tool, ainasofea.my, 12 Jalan Kenanga, 50450 Kuala Lumpur, IC 900101-14-5678, boss Lim Mei Hua 03-22223333 mei@boss.example";
/** Nothing that looks like this may be in a request, however it is written. */
const SECRETS = [
  /aina/i, /sofea/i, /rahman/i, /private\.example/i, /345\D*6789/, /kenanga/i, /50450/, /kuala lumpur/i,
  /900101/, /lim mei|mei hua/i, /2222\D*3333/, /boss\.example/i, /photo-bytes/, /12-000/, /sulung/i, /@/,
];

const POST = `Finance Executive

Requirements:
- Hands-on with SAP
- Reconciliation

Apply to ${CONTACT.email} or hr@company.example, 03-7788 9900`;

/** An example resume with the user's details typed into everything that takes text. */
function planted(discipline: DisciplineId): Workspace {
  const ws = buildExample(discipline);
  const { profile } = ws;
  Object.assign(profile.contact, CONTACT, { photo: { src: "data:photo-bytes", zoom: 1, offsetX: 0, offsetY: 0 } });
  const add = (text: string) => `${text} ${PLANTED}`;
  for (const section of profile.sections) {
    section.title = `${section.title} of Aina`;
    if (section.kind === "text") for (const item of section.items) item.text = model.fromPlain(add(model.toPlain(item.text)));
    if (section.kind === "skills") for (const group of section.items) group.skills.push({ id: `${group.id}-x`, text: PLANTED });
    if (section.kind === "list") section.items.push({ id: `${section.id}-x`, text: PLANTED });
    if (section.kind === "credentials") for (const item of section.items) item.note = PLANTED;
    if (section.kind !== "entries") continue;
    for (const entry of section.items) {
      entry.title = model.fromPlain(add(model.toPlain(entry.title)));
      entry.organisation = add(entry.organisation);
      entry.summary = model.fromPlain(PLANTED);
      entry.link = { url: "https://ainasofea.my/work", label: "Aina" };
      entry.fields.push({ key: "x", label: "Aina's", value: PLANTED });
      for (const point of entry.points) point.text = model.fromPlain(add(model.toPlain(point.text)));
    }
  }
  profile.sections.push(
    {
      id: "refs", role: "references", kind: "references", title: "References",
      items: [{ id: "ref", name: "Lim Mei Hua", role: "Director", company: "Firma", email: "mei@boss.example", phone: "03-2222 3333" }],
    },
    {
      id: "personal", role: "custom", kind: "text", title: "Personal Particulars",
      items: [{ id: "personal-1", text: model.fromPlain("Anak sulung, single, born 1 Jan 1990") }],
    },
  );
  const [base] = ws.resumes;
  base.layout.push(...["refs", "personal"].map((sectionId) => ({ sectionId, region: "main" as const, visible: true })));
  model.createTailoredResume(ws, base.id, {
    name: "Tailored",
    target: { company: "Syarikat Aina", jobTitle: "Executive for Aina", description: POST },
  });
  const tailored = model.getResume(ws, ws.activeResumeId)!;
  tailored.coverLetter = { ...createEmptyCoverLetter(), greeting: "Dear Ms Lim Mei Hua", signature: CONTACT.name, paragraphs: [PLANTED, "", `I am Aina. ${PLANTED}`] };
  return ws;
}

/** Every request this workspace can lead to. */
function everyRequest(ws: Workspace): AnyRequest[] {
  const input = inputFor(ws);
  const entries = input.resolved.sections.flatMap((section) => (section.kind === "entries" ? section.items : []));
  const answers = [{ question: "How many did Aina do?", answer: PLANTED }];
  const requests = [
    ...entries.flatMap((entry) => entry.points.map((point) => preparePoint(input, point.id, answers))),
    ...entries.map((entry) => prepareQuestions(input, entry.id)),
    preparePoint(input, "example-summary-1"),
    preparePoint(input, "personal-1"),
    prepareSummary(input, "example-summary"),
    prepareTailoring(input),
    prepareReview(input),
    prepareLetter(input, { company: "Syarikat Aina", jobTitle: "Executive for Aina" }),
  ];
  return requests.filter((request) => request !== undefined) as AnyRequest[];
}

describe("what leaves the browser", () => {
  it.each(["general", "it", "hr", "accounting"] as const)("never contains a contact detail, for %s", (discipline) => {
    const requests = everyRequest(planted(discipline));
    expect(new Set(requests.map(({ task }) => task))).toEqual(
      new Set(["point", "questions", "summary", "tailor", "review", "letter"]),
    );
    for (const { task, body } of requests) {
      const text = JSON.stringify(body);
      for (const secret of SECRETS) expect(text, `${task}: ${secret}`).not.toMatch(secret);
      // What the server would refuse must never be offered.
      expect(AiRequestSchema.safeParse(body).error?.issues ?? [], task).toEqual([]);
    }
  });

  it("does not send what the resume hides, or our own ids", () => {
    const ws = build({ jobs: [{ points: ["Prepared public accounts", "Kept secret accounts"] }], skills: ["Excel"] });
    model.setHidden(ws, "base", "job1-p2", true);
    const text = JSON.stringify(prepareReview(inputFor(ws))!.body);
    expect(text).toContain("public");
    expect(text).not.toContain("secret");
    expect(text).not.toContain("job1");
    expect(preparePoint(inputFor(ws), "job1-p2")).toBeUndefined();
  });

  it("sends a point with its job title and only the requirements it answers", () => {
    const ws = build({
      discipline: "accounting",
      post: "Finance Executive\n\nRequirements:\n- Experience with SAP\n- Payroll processing",
      jobs: [{ title: "Accounts Clerk", organisation: "Contoh Bhd", points: ["Posted invoices in SAP", "Filed letters"] }],
    });
    expect(preparePoint(inputFor(ws), "job1-p1")!.body).toEqual({
      task: "point",
      discipline: "accounting",
      stage: "mid",
      text: "Posted invoices in SAP",
      jobTitle: "Accounts Clerk",
      requirements: ["Experience with SAP"],
      answers: [],
    });
    expect(preparePoint(inputFor(ws), "job1-p2")!.body.requirements).toEqual([]);
  });

  it("has nothing to send where there is nothing to work on", () => {
    const input = inputFor(build({ jobs: [{ points: [""] }] }));
    expect(preparePoint(input, "job1-p1")).toBeUndefined();
    expect(prepareQuestions(input, "job1")).toBeUndefined();
    expect(prepareTailoring(input)).toBeUndefined();
    expect(prepareLetter(input, { company: "", jobTitle: "" })).toBeUndefined();
    const empty = inputFor(build({}));
    expect(prepareSummary(empty, "summary")).toBeUndefined();
    expect(prepareReview(empty)).toBeUndefined();
  });
});

const JOBS: ResumeSpec = {
  discipline: "accounting",
  summary: "Accounts clerk with SAP experience",
  jobs: [
    { organisation: "Contoh Bhd", points: ["Filed letters", "Posted 40 invoices a day in SAP", "Answered phones", "Made coffee"] },
    { organisation: "Lain Bhd", points: ["Counted stock", "Checked 90 claims"] },
  ],
  post: "Finance Executive\n\nRequirements:\n- SAP",
};

describe("reading an answer", () => {
  it("shows clean wordings first, marks invented ones and drops unusable ones", () => {
    const ws = build(JOBS);
    const { read } = preparePoint(inputFor(ws), "job1-p2")!;
    const { suggestions } = read({
      options: [
        "Posted 90 invoices a day in SAP",
        "Posted X invoices a day",
        "Posted 40 invoices a day in SAP.",
        "Entered 40 invoices into SAP each day",
        "entered 40 invoices into sap each day",
      ],
    });
    expect(suggestions).toHaveLength(1);
    const [{ operation, claims, basedOn }] = suggestions;
    expect(operation).toEqual({
      op: "replaceText",
      id: "job1-p2",
      options: [model.fromPlain("Entered 40 invoices into SAP each day"), model.fromPlain("Posted 90 invoices a day in SAP")],
    });
    expect(claims).toEqual([[], [expect.objectContaining({ text: "90", elsewhere: true })]]);
    expect(basedOn).toBe("Posted 40 invoices a day in SAP");
    expect(isSettled(suggestions[0])).toBe(false);
  });

  it("accepts a figure the user just gave, and puts contact details back", () => {
    const ws = build({ jobs: [{ points: ["Ran the shop with Nur"] }] });
    const { body, read } = preparePoint(inputFor(ws), "job1-p1", [{ question: "How many staff?", answer: "about 7" }])!;
    expect(body.text).toBe("Ran the shop with [NAME_1]");
    const [{ operation, claims }] = read({ options: ["Ran a shop of 7 staff with [NAME_1]"] }).suggestions;
    expect(operation).toMatchObject({ options: [[{ text: "Ran a shop of 7 staff with Nur" }]] });
    expect(claims).toEqual([[]]);
  });

  it("does nothing once the text has changed", () => {
    const ws = build(JOBS);
    const [suggestion] = preparePoint(inputFor(ws), "job1-p2")!.read({ options: ["Entered 40 invoices into SAP each day"] }).suggestions;
    model.setText(ws, ws.activeResumeId, "job1-p2", model.fromPlain("Something else"));
    const before = JSON.stringify(ws);
    expect(applySuggestion(ws, ws.activeResumeId, suggestion)).toBe(false);
    expect(JSON.stringify(ws)).toBe(before);
  });

  it("turns a tailoring answer into operations, and ignores ids it made up", () => {
    const ws = build(JOBS);
    const { body, read } = prepareTailoring(inputFor(ws))!;
    const experience = body.resume.sections.find(({ role }) => role === "experience")!;
    const [first, second] = experience.entries!;
    const [letters, invoices, phones, coffee] = first.points;
    const { suggestions } = read({
      rewrites: [
        { id: invoices.id, text: "Entered 40 invoices into SAP each day", reason: "Shows SAP." },
        { id: invoices.id, text: "A second go at the same point", reason: "" },
        { id: "p99", text: "Ran the company", reason: "" },
        { id: first.id, text: "An entry is not a line", reason: "" },
      ],
      orders: [
        { entry: first.id, points: [invoices.id, "p99", invoices.id], reason: "SAP first." },
        { entry: second.id, points: second.points.map(({ id }) => id), reason: "Already so." },
        { entry: "e9", points: [], reason: "" },
      ],
      hide: [
        { id: coffee.id, reason: "Not relevant." },
        { id: phones.id, reason: "Not relevant." },
        { id: letters.id, reason: "This would leave one." },
        { id: second.points[0].id, reason: "This too." },
      ],
    });
    expect(suggestions.map(({ rule, operation }) => [rule, operation])).toEqual([
      ["ai-wording", { op: "replaceText", id: "job1-p2", options: [model.fromPlain("Entered 40 invoices into SAP each day")] }],
      ["ai-order", { op: "reorder", parentId: "job1", order: ["job1-p2", "job1-p1", "job1-p3", "job1-p4"] }],
      ["ai-hide", { op: "hide", id: "job1-p4" }],
      ["ai-hide", { op: "hide", id: "job1-p3" }],
    ]);
    const id = ws.activeResumeId;
    for (const suggestion of suggestions) expect(applySuggestion(ws, id, suggestion)).toBe(true);
    const { sections } = inputFor(ws).resolved;
    const [job] = sections.find((section) => section.id === "exp")!.items as model.Entry[];
    expect(job.points.map(({ text }) => model.toPlain(text))).toEqual(["Entered 40 invoices into SAP each day", "Filed letters"]);
    // The main resume is as it was.
    expect(model.toPlain((model.findItem(ws, "job1") as model.Entry).points[1].text)).toBe("Posted 40 invoices a day in SAP");
  });

  it("does not repeat what was rejected", () => {
    const ws = build(JOBS);
    const answer = { rewrites: [], orders: [], hide: [{ id: "p5", reason: "" }] };
    const [suggestion] = prepareTailoring(inputFor(ws))!.read(answer).suggestions;
    model.getResume(ws, ws.activeResumeId)!.dismissed.push(suggestion.id);
    expect(prepareTailoring(inputFor(ws))!.read(answer).suggestions).toEqual([]);
  });

  it("drafts a first summary as one step, and only while there is none", () => {
    const ws = build({ ...JOBS, summary: undefined, post: undefined });
    const [suggestion] = prepareSummary(inputFor(ws), "summary")!.read({ options: ["Clerk who posts 40 invoices a day in SAP"] }).suggestions;
    expect(suggestion.claims).toEqual([[]]);
    expect(applySuggestion(ws, "base", suggestion)).toBe(true);
    expect(applySuggestion(ws, "base", suggestion)).toBe(false);
    const summary = ws.profile.sections[0];
    expect(summary.kind === "text" && summary.items.map(({ text }) => model.toPlain(text))).toEqual(["Clerk who posts 40 invoices a day in SAP"]);
  });

  it("lets a summary give the years the dates add up to, and no more", () => {
    const ws = build({ ...JOBS, jobs: [{ ...JOBS.jobs![0], start: "Jan 2015", end: "Dec 2020" }] });
    const { body, read } = prepareSummary(inputFor(ws), "summary")!;
    expect(body.years).toBe(6);
    const claimed = (text: string) => read({ options: [text] }).suggestions[0].claims![0].map((claim) => claim.text);
    expect(claimed("Clerk with over 6 years of SAP work")).toEqual([]);
    expect(claimed("Clerk with over 8 years of SAP work")).toEqual(["8"]);
  });

  it("asks about points it was shown, at most four", () => {
    const ws = build(JOBS);
    const { read } = prepareQuestions(inputFor(ws), "job1")!;
    const ask = (point: string, question = `About ${point}?`) => ({ point, question });
    const { suggestions } = read({ questions: [ask("p9"), ask("p1", " "), ask("p1"), ask("p2"), ask("p3"), ask("p4"), ask("p4", "More?")] });
    expect(suggestions.map(({ target }) => target?.childId)).toEqual(["job1-p1", "job1-p2", "job1-p3", "job1-p4"]);
    expect(suggestions.every((suggestion) => !suggestion.operation && suggestion.question)).toBe(true);
  });

  it("ties findings to their place, or to the whole resume", () => {
    const { read } = prepareReview(inputFor(build(JOBS)))!;
    const { impression, suggestions } = read({
      impression: "Knows **SAP**.",
      findings: [
        { id: "p3", title: "Lead with SAP.", advice: "I look for it first." },
        { id: "nowhere", title: "Say what you want next", advice: "It is not clear." },
        { id: "", title: "", advice: "No title." },
      ],
    });
    expect(impression).toBe("Knows SAP.");
    expect(suggestions.map(({ title, target }) => [title, target?.childId])).toEqual([
      ["Lead with SAP", "job1-p2"],
      ["Say what you want next", undefined],
    ]);
  });

  it("changes letter paragraphs one for one, or not at all", () => {
    const ws = build(JOBS);
    const resume = model.getResume(ws, ws.activeResumeId)!;
    resume.coverLetter = { ...createEmptyCoverLetter(), paragraphs: ["I post 40 invoices a day in SAP.", "", "I want to join Firma."] };
    const { body, read } = prepareLetter(inputFor(ws), { company: "Firma", jobTitle: "Finance Executive" })!;
    expect(body.paragraphs).toHaveLength(2);
    expect(read({ paragraphs: ["Only one"] }).letter).toEqual([]);
    const { letter } = read({ paragraphs: ["Each day I post 50 invoices in SAP.", "The Finance Executive role at Firma appeals to me."] });
    expect(letter!.map(({ index, claims }) => [index, claims.map(({ text }) => text)])).toEqual([[0, ["50"]], [2, []]]);
  });
});
