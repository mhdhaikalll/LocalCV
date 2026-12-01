import {
  IconAddressBook,
  IconAlignLeft,
  IconBolt,
  IconBriefcase,
  IconCertificate,
  IconFolders,
  IconHeart,
  IconLanguage,
  IconListDetails,
  IconSchool,
  IconUserCircle,
  IconUsersGroup,
  type Icon,
} from "@tabler/icons-react";
import type { ResumeDocument, SectionId } from "@/lib/schema";

export type EditorSectionId = SectionId | "contact";

export const SECTION_ICONS: Record<EditorSectionId, Icon> = {
  contact: IconUserCircle,
  summary: IconAlignLeft,
  experience: IconBriefcase,
  education: IconSchool,
  projects: IconFolders,
  skills: IconBolt,
  certifications: IconCertificate,
  extracurriculars: IconUsersGroup,
  additional: IconListDetails,
  references: IconAddressBook,
  languages: IconLanguage,
  interests: IconHeart,
};

export interface SectionStatus {
  filled: boolean;
  /** One short line under the section title, e.g. "3 entries". */
  summary: string;
}

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

function countStatus(count: number, one: string, many?: string): SectionStatus {
  return count > 0
    ? { filled: true, summary: plural(count, one, many) }
    : { filled: false, summary: "Not started" };
}

/**
 * A glanceable summary of how far each section has got, so the form list reads
 * as a checklist rather than a column of identical headings.
 */
export function sectionStatus(document: ResumeDocument, id: EditorSectionId): SectionStatus {
  switch (id) {
    case "contact": {
      const name = document.contact.name.trim();
      const channels = [
        document.contact.email,
        document.contact.phone,
        document.contact.linkedin,
        document.contact.website,
      ].filter((value) => value?.trim()).length;
      if (!name) return { filled: false, summary: "Name, email and links" };
      return {
        filled: true,
        summary: channels ? `${name} · ${plural(channels, "link")}` : name,
      };
    }
    case "summary": {
      const words = document.summary.trim().split(/\s+/).filter(Boolean).length;
      return words
        ? { filled: true, summary: plural(words, "word") }
        : { filled: false, summary: "A short professional pitch" };
    }
    case "experience":
      return countStatus(document.experience.length, "role");
    case "education":
      return countStatus(document.education.length, "entry", "entries");
    case "projects":
      return countStatus(document.projects.length, "project");
    case "skills":
      return countStatus(document.skills.length, "group");
    case "certifications":
      return countStatus(document.certifications.length, "certificate");
    case "extracurriculars":
      return countStatus(document.extracurriculars.length, "activity", "activities");
    case "additional":
      return countStatus(document.additional.entries.length, "entry", "entries");
    case "references":
      return countStatus(document.references.length, "reference");
    case "languages":
      return countStatus(document.languages.filter((l) => l.trim()).length, "language");
    case "interests":
      return countStatus(document.interests.filter((i) => i.trim()).length, "interest");
    default:
      return { filled: false, summary: "" };
  }
}
