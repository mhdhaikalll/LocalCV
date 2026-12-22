import { z } from "zod";
import { migrateV1 } from "./migrate-v1";
import { WorkspaceSchema, type Workspace } from "./schema";
import { repairWorkspace } from "./workspace";

/** Unchanged from v1, so both versions recognise each other's files. */
const FORMAT = "resume-maker";

const V2Schema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(2),
  workspace: WorkspaceSchema,
});

export function serializeBackup(workspace: Workspace): string {
  return JSON.stringify(
    { format: FORMAT, version: 2, workspace, exportedAt: new Date().toISOString() },
    null,
    2,
  );
}

export type BackupResult =
  | { ok: true; workspace: Workspace }
  | { ok: false; error: string };

/** Read a v2 backup, or upgrade a v1 one. */
export function parseBackup(text: string): BackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This is not a valid JSON file." };
  }

  const head = z
    .object({ format: z.literal(FORMAT), version: z.number() })
    .loose()
    .safeParse(raw);
  if (!head.success) {
    return { ok: false, error: "This file is not a ResumeLah backup." };
  }

  if (head.data.version === 1) {
    if (typeof head.data.document !== "object" || head.data.document === null) {
      return { ok: false, error: "This backup has no resume in it." };
    }
    const { document, settings, coverLetter } = head.data;
    return { ok: true, workspace: migrateV1({ document, settings, coverLetter }) };
  }
  if (head.data.version > 2) {
    return { ok: false, error: "This backup was made by a newer version of ResumeLah." };
  }

  const parsed = V2Schema.safeParse(raw);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(".");
    return {
      ok: false,
      error: `This backup is damaged${where ? ` (at ${where})` : ""}. Nothing was imported.`,
    };
  }
  return { ok: true, workspace: repairWorkspace(parsed.data.workspace) };
}
