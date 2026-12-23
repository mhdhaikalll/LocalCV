import { checkResume } from "@/lib/check";
import { buildExample, buildTailoredExample } from "@/lib/examples";
import {
  getResume,
  resolveResume,
  updateDesign,
  type DisciplineId,
  type ResolvedResume,
  type Workspace,
} from "@/lib/model";
import { chooseTemplate, layoutResume, TEMPLATE_SPECS, type ResumeLayout } from "@/lib/render";
import type { TemplateId } from "@/lib/schema/settings";
import { advise } from "@/lib/suggestions";

export const PALETTES = [
  { name: "Deep teal", primary: "#235154", accent: "#478f94" },
  { name: "Ink", primary: "#1f2933", accent: "#52606d" },
  { name: "Navy", primary: "#1e3a5f", accent: "#3b6ea5" },
  { name: "Oxblood", primary: "#5f2430", accent: "#96505c" },
  { name: "Olive", primary: "#3f4a2c", accent: "#6f7d4a" },
];

/** Drawn here so the photo layouts show their shape without a real person. */
const PLACEHOLDER_PHOTO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"><rect width="640" height="640" fill="#dde6e8"/><circle cx="320" cy="252" r="112" fill="#b0c2c6"/><path d="M320 392c-104 0-188 66-188 148v100h376V540c0-82-84-148-188-148z" fill="#b0c2c6"/></svg>`,
)}`;

const openResume = (ws: Workspace) => getResume(ws, ws.activeResumeId)!;

export interface ExamplePage {
  resolved: ResolvedResume;
  layout: ResumeLayout;
}

/** A field's example resume in a template, drawn by the same code as the editor. */
export function examplePage(
  discipline: DisciplineId,
  templateId: TemplateId = "classic",
  palette = 0,
): ExamplePage {
  const workspace = buildExample(discipline);
  const id = workspace.activeResumeId;
  chooseTemplate(workspace, id, templateId);
  const { primary, accent } = PALETTES[palette];
  updateDesign(workspace, id, { primaryColor: primary, accentColor: accent });
  if (TEMPLATE_SPECS[templateId].header.photo) {
    workspace.profile.contact.photo = { src: PLACEHOLDER_PHOTO, zoom: 1, offsetX: 0, offsetY: 0 };
  }
  const resolved = resolveResume(workspace.profile, openResume(workspace));
  return { resolved, layout: layoutResume(resolved) };
}

/** What the editor would say about the example resume and a job post. */
export function exampleCheck(discipline: DisciplineId, description: string) {
  const workspace = buildTailoredExample(discipline, description);
  const { profile } = workspace;
  const resume = openResume(workspace);
  const input = { profile, resume, resolved: resolveResume(profile, resume), lines: {} };
  const advice = advise(input);
  return { score: checkResume(input, advice).score, terms: advice.job?.match.terms ?? [] };
}
