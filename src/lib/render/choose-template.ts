import { getResume, updateDesign, type SectionRole, type Workspace } from "@/lib/model";
import type { TemplateId } from "@/lib/schema/settings";
import { TEMPLATE_SPECS } from "./specs";

/** Short sections that read well in a narrow column. */
const SIDE_ROLES = new Set<SectionRole>([
  "education",
  "skills",
  "systems",
  "certifications",
  "languages",
  "interests",
]);

/**
 * Switch template. The first time one has a side column, the short sections
 * move into it, because a two-column page with an empty column helps nobody.
 * After that the user's own arrangement is kept.
 */
export function chooseTemplate(ws: Workspace, resumeId: string, templateId: TemplateId): void {
  const resume = getResume(ws, resumeId);
  if (!resume) return;
  updateDesign(ws, resumeId, { templateId });
  if (!TEMPLATE_SPECS[templateId].side) return;
  if (resume.layout.some((placement) => placement.region === "side")) return;
  const roles = new Map(ws.profile.sections.map((section) => [section.id, section.role]));
  for (const placement of resume.layout) {
    if (SIDE_ROLES.has(roles.get(placement.sectionId)!)) placement.region = "side";
  }
}
