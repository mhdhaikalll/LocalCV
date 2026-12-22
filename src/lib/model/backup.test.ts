import { describe, expect, it } from "vitest";
import { buildExportEnvelope, createDefaultSettings, sanitizeDocument } from "@/lib/schema";
import { LEGACY_STORED_DOCUMENT } from "@/lib/schema/legacy-payload.fixture";
import { parseBackup, serializeBackup } from "./backup";
import { createTailoredResume, setText } from "./edit";
import { migrateV1 } from "./migrate-v1";
import { fromPlain } from "./rich-text";

function workspace() {
  const ws = migrateV1({ document: LEGACY_STORED_DOCUMENT });
  const id = createTailoredResume(ws, ws.activeResumeId, {
    name: "Job",
    target: { company: "A", jobTitle: "B", description: "C" },
  })!;
  const summary = ws.profile.sections.find((s) => s.role === "summary")!;
  setText(ws, id, summary.items[0].id, fromPlain("Reworded"));
  return ws;
}

describe("backup", () => {
  it("round-trips a v2 workspace exactly", () => {
    const ws = workspace();
    expect(parseBackup(serializeBackup(ws))).toEqual({ ok: true, workspace: ws });
  });

  it("upgrades a file exported by the current app", () => {
    const envelope = buildExportEnvelope(sanitizeDocument(LEGACY_STORED_DOCUMENT), createDefaultSettings());
    const result = parseBackup(JSON.stringify(envelope));
    expect(result.ok && result.workspace.profile.contact.name).toBe("Priya Raman");
  });

  it("explains what is wrong instead of importing part of a file", () => {
    const damaged = JSON.parse(serializeBackup(workspace()));
    damaged.workspace.profile.sections[0].kind = "mystery";
    const cases: [string, RegExp][] = [
      ["{oops", /not a valid JSON/],
      ["{}", /not a ResumeLah backup/],
      [JSON.stringify({ format: "resume-maker", version: 1 }), /no resume/],
      [JSON.stringify({ format: "resume-maker", version: 3 }), /newer version/],
      [JSON.stringify(damaged), /damaged \(at workspace\.profile\.sections\.0/],
    ];
    for (const [text, message] of cases) {
      const result = parseBackup(text);
      expect(result.ok ? "" : result.error).toMatch(message);
    }
  });
});
