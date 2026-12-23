import { describe, expect, it } from "vitest";
import { buildExample, buildTailoredExample, EXAMPLES } from "@/lib/examples";
import {
  createWorkspace,
  fromPlain,
  getResume,
  resolveResume,
  toPlain,
  type DisciplineId,
  type ResolvedResume,
  type Workspace,
} from "@/lib/model";
import { COVER_LETTER_TONES, createEmptyCoverLetter } from "@/lib/schema/cover-letter";
import { readJob } from "@/lib/suggestions";
import { checkLetter, draftLetter, findSources, unsupportedNumbers, wordCount, type GenerateInput } from ".";
import { allSentences } from "./sentences";

const FIELDS = Object.keys(EXAMPLES) as DisciplineId[];

function inputFor(workspace: Workspace, extra: Partial<GenerateInput> = {}): GenerateInput {
  const resume = resolveResume(workspace.profile, getResume(workspace, workspace.activeResumeId)!);
  return {
    resume,
    jobTitle: resume.target?.jobTitle ?? "",
    company: resume.target?.company ?? "",
    tone: "direct",
    emphasis: "experience",
    match: readJob(workspace.profile, resume)?.match,
    ...extra,
  };
}
const draft = (input: GenerateInput) => draftLetter(input)!;
const textOf = (input: GenerateInput) => draft(input).paragraphs.join("\n");
const pointsOf = (resume: ResolvedResume) =>
  resume.sections.flatMap((section) =>
    section.kind === "entries" ? section.items.flatMap((entry) => entry.points.map((p) => toPlain(p.text))) : [],
  );

describe("a drafted letter", () => {
  it.each(FIELDS.flatMap((field) => COVER_LETTER_TONES.map((tone) => [field, tone] as const)))(
    "for %s, %s, says nothing it should not",
    (field, tone) => {
      const input = inputFor(buildTailoredExample(field), { tone });
      const letter = { ...createEmptyCoverLetter(), ...draft(input) };
      const failed = checkLetter(letter, input.resume, input).filter((check) => !check.passed);
      // It may be short: why someone wants the job is theirs to add.
      expect(failed.map(({ id }) => id).filter((id) => id !== "length")).toEqual([]);
      const words = wordCount(letter.paragraphs.join(" "));
      expect(words).toBeGreaterThan(130);
      expect(words).toBeLessThan(300);
      expect(unsupportedNumbers(letter, input.resume, `${input.company} ${input.jobTitle}`)).toEqual([]);
    },
  );

  it("is the same every time", () => {
    const input = inputFor(buildTailoredExample("it"));
    expect(draftLetter(input)).toEqual(draftLetter(input));
  });

  it("opens with the point that best answers the post", () => {
    const [opening] = draft(inputFor(buildTailoredExample("accounting"))).paragraphs;
    expect(opening).toMatch(/Assistant Finance Manager .* Contoh Foods/);
    expect(opening).toMatch(/month-end close|consolidation/);
  });

  it("uses the user's own words, once each", () => {
    const input = inputFor(buildTailoredExample("hr"));
    const text = textOf(input).toLowerCase();
    const quoted = pointsOf(input.resume).filter((point) => text.includes(point.toLowerCase().replace(/\.$/, "")));
    expect(quoted.length).toBeGreaterThanOrEqual(3);
    for (const point of quoted) {
      expect(text.split(point.toLowerCase().replace(/\.$/, "")).length - 1, point).toBe(1);
    }
  });

  it("only says the post asks for skills that it does ask for", () => {
    const workspace = buildTailoredExample("it");
    const text = textOf(inputFor(workspace));
    expect(text).toContain("TypeScript");
    expect(text).not.toContain("PHP");
    // The post wants it and the resume does not have it.
    expect(text).not.toContain("Kubernetes");
  });

  it("writes skills in lower case unless they are names", () => {
    const text = textOf(inputFor(buildExample("accounting")));
    expect(text).toContain("month-end close, consolidation, bank reconciliation");
    expect(textOf(inputFor(buildExample("it")))).toContain("TypeScript, PHP, Go and SQL");
  });

  it("says nothing about a post when there is none", () => {
    const text = textOf(inputFor(buildExample("it"), { jobTitle: "Engineer", company: "Contoh" }));
    expect(text).not.toMatch(/\bpost\b|requirement|calls for/i);
  });

  it("claims a current job only when there is one", () => {
    const workspace = buildExample("hr");
    expect(textOf(inputFor(workspace))).toContain("I am currently Senior HR Executive at Kilang Maju.");
    for (const section of workspace.profile.sections) {
      if (section.kind === "entries") for (const entry of section.items) entry.current = false;
    }
    expect(textOf(inputFor(workspace))).not.toContain("currently");
  });

  it("leads with a project for someone without a job yet", () => {
    const workspace = buildExample("it", "entry");
    for (const section of workspace.profile.sections) if (section.role === "experience") section.items = [];
    expect(draft(inputFor(workspace)).paragraphs[0]).toContain("OpenAPI");
  });

  it("adds a project when asked to", () => {
    expect(textOf(inputFor(buildExample("it"), { emphasis: "projects" }))).toContain("Solat Times API");
  });

  it("has nothing to write from an empty resume", () => {
    expect(draftLetter(inputFor(createWorkspace()))).toBeUndefined();
  });

  it("reads well without a company, a role or a name", () => {
    const { greeting, subject, paragraphs } = draft(inputFor(buildExample("accounting")));
    expect(greeting).toBe("Dear Hiring Manager,");
    expect(subject).toBe("Job application");
    expect(paragraphs.join(" ")).not.toMatch(/undefined|\{|\}| {2}/);
    expect(draft(inputFor(buildExample("it"), { recipient: "Ms Chen" })).greeting).toBe("Dear Ms Chen,");
  });

  it("turns points and summaries into sentences without changing what they say", () => {
    const workspace = buildExample("general");
    const [summary] = workspace.profile.sections.filter((section) => section.kind === "text");
    const [jobs] = workspace.profile.sections.filter((section) => section.role === "experience");
    if (jobs.kind !== "entries") throw new Error("not entries");
    const say = (text: string, intro?: string) => {
      if (intro) summary.items = [{ id: "s", text: fromPlain(intro) }];
      jobs.items = [{ ...jobs.items[0], points: [{ id: "p", text: fromPlain(text), level: 0, tags: [] }] }];
      return textOf(inputFor(workspace));
    };
    expect(say("Rebuilt the {tracker}")).toContain("at Selatan Logistik, I rebuilt the {tracker}.");
    expect(say("Experienced in planning routes")).toContain("Experienced in planning routes (Selatan Logistik).");
    expect(say("Ran it", "HR executive with six years in retail.")).toContain("I am an HR executive with six years");
    expect(say("Ran it", "Accountant who closes on time")).toContain("I am an accountant who closes on time.");
    expect(say("Ran it", "Passionate about people with stories.")).toContain("Passionate about people");
    expect(say("Ran it", "I plan routes with care.")).toContain("I plan routes with care.");
  });
});

describe("where a paragraph comes from", () => {
  it("names the points it quotes, also after editing around them", () => {
    const input = inputFor(buildTailoredExample("accounting"));
    const [opening] = draft(input).paragraphs;
    const [source] = findSources(`Edited. ${opening}`, input.resume);
    expect(source).toMatchObject({ label: expect.stringMatching(/^Teratai Holdings, point \d$/) });
    expect(findSources("I like spreadsheets.", input.resume)).toEqual([]);
  });
});

describe("the sentences", () => {
  it("claim nothing the resume may not back up", () => {
    for (const { text } of allSentences()) {
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toMatch(/years|every (?:day|week)|daily|short notice|start soon|stack|shipped|I am writing to/i);
    }
  });

  it("name the role and the company in every opening", () => {
    for (const { slot, text } of allSentences()) {
      if (slot === "opening") expect(text).toMatch(/\{role\}.*\{company\}|\{company\}.*\{role\}/);
    }
  });
});
