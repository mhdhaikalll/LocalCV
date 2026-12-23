import type { SectionRole } from "@/lib/model";

export type Layer =
  | "rose"
  | "pandan"
  | "telang"
  | "corn"
  | "ubi"
  | "jingga"
  | "selasih"
  | "gula"
  | "santan";

/**
 * The layer each kind of section is, everywhere it is drawn (styles/tokens.css).
 * Always beside a name or an icon: colour is never the only sign.
 */
export const ROLE_LAYERS: Record<SectionRole, Layer> = {
  summary: "corn",
  achievements: "jingga",
  experience: "pandan",
  engagements: "selasih",
  education: "ubi",
  projects: "jingga",
  skills: "telang",
  systems: "gula",
  certifications: "selasih",
  activities: "jingga",
  awards: "corn",
  languages: "santan",
  interests: "gula",
  references: "gula",
  // Rose is the ground everywhere else, so only a section of one's own has it.
  custom: "rose",
};
