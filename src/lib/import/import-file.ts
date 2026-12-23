import { applyPack } from "@/lib/disciplines";
import {
  BASE_RESUME_NAME,
  createBaseResume,
  fromPlain,
  parseBackup,
  type Language,
  type Resume,
  type Section,
  type Workspace,
} from "@/lib/model";
import { uuid } from "@/lib/uuid";
import type { Block } from "./blocks";
import { readDocx } from "./docx-file";
import { loadPdfJs, readPdfPages } from "./pdf-file";
import { layoutPdf } from "./pdf-layout";
import { readSection, recognise, type FoundResume } from "./recognise";

/** A backup is exact. What was found in a PDF or Word file has to be checked. */
export type ImportedFile =
  | { exact: true; workspace: Workspace }
  | { exact: false; found: FoundResume; warnings: string[] };

export const IMPORT_ACCEPT =
  ".pdf,.docx,.json,application/pdf,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const MALAY =
  /\b(?:ringkasan|objektif|profil|tentang saya|pencapaian|pengalaman|pekerjaan|latihan industri|pendidikan|kelayakan|kelulusan|projek|kemahiran|kepakaran|sijil|pensijilan|keahlian|kokurikulum|aktiviti|sukarelawan|anugerah|bahasa|minat|hobi|rujukan|maklumat)\b/i;

/** Malay when most headings are, so the ones we set match the ones in the file. */
function languageOf(titles: string[]): Language {
  return titles.filter((title) => MALAY.test(title)).length * 2 > titles.length ? "ms" : "en";
}

const LEFTOVER_TITLE = "Other text from the file";

/**
 * The resume a file becomes. Its look, field and stage come from the resume it
 * replaces, because the file says nothing about them, and sections follow the
 * field's order. Text that fitted nowhere is kept in a hidden section.
 */
export function workspaceFromFound(
  { contact, sections, leftover }: FoundResume,
  current: Pick<Resume, "discipline" | "track" | "stage" | "design">,
): Workspace {
  const read = sections.flatMap((found) => readSection(found) ?? []);
  const rest: Section[] = leftover.length
    ? [{ id: uuid(), role: "custom", kind: "text", title: LEFTOVER_TITLE, items: leftover.map((text) => ({ id: uuid(), text: fromPlain(text) })) }]
    : [];
  const profile = { contact, sections: [...read, ...rest] };
  const base = createBaseResume(profile, BASE_RESUME_NAME);
  for (const placement of base.layout) {
    if (placement.sectionId === rest[0]?.id) placement.visible = false;
  }
  // Styles set on single sections belong to sections that are now gone.
  base.design = structuredClone({ ...current.design, sections: {}, entries: {}, points: {} });
  const workspace: Workspace = { version: 2, profile, resumes: [base], activeResumeId: base.id };
  base.language = languageOf(sections.map(({ title }) => title));
  applyPack(workspace, base.id, current);
  return workspace;
}

function warningsFor({ contact, sections }: FoundResume): string[] {
  const has = (role: string) => sections.some((section) => section.role === role);
  return [
    ...(contact.name ? [] : ["No name was found. Text in the header of a Word file cannot be read."]),
    ...(contact.email ? [] : ["No email address was found."]),
    ...(has("experience") || has("education") ? [] : ["No Experience or Education heading was found, so the text may be in the wrong place."]),
  ];
}

async function readBlocks(file: File): Promise<Block[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) {
    try {
      return layoutPdf(await readPdfPages(await loadPdfJs(), new Uint8Array(await file.arrayBuffer())));
    } catch (error) {
      if (error instanceof Error && error.name === "PasswordException") {
        throw new Error("This PDF has a password. Save a copy without one and try again.");
      }
      if (error instanceof Error && error.name === "InvalidPDFException") {
        throw new Error("This PDF is damaged, or is not really a PDF. Nothing was changed.");
      }
      throw error;
    }
  }
  if (name.endsWith(".docx")) {
    const data = await file.arrayBuffer();
    try {
      return await readDocx(data);
    } catch {
      throw new Error("This Word file could not be opened. Save it again as .docx, or as a PDF, and try once more.");
    }
  }
  if (name.endsWith(".doc")) throw new Error("Older .doc files cannot be read. Save it as .docx and try again.");
  throw new Error("That kind of file cannot be read. Choose a PDF, a Word file (.docx) or a ResumeLah backup.");
}

/** Read a PDF, a Word file or a backup, all in this browser. Throws with a message to show. */
export async function readImportFile(file: File): Promise<ImportedFile> {
  if (file.name.toLowerCase().endsWith(".json")) {
    const result = parseBackup(await file.text());
    if (!result.ok) throw new Error(result.error);
    return { exact: true, workspace: result.workspace };
  }
  const blocks = await readBlocks(file);
  if (!blocks.some((column) => column.length)) {
    throw new Error("No text was found in this file. It may be a scan or a picture. Type your details in instead, or import a Word file.");
  }
  const found = recognise(blocks);
  return { exact: false, found, warnings: warningsFor(found) };
}
