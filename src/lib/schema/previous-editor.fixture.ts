import { createEmptyDocument, type ResumeDocument } from "@/lib/schema";

/** Which sections the previous editor printed, in order. Moving to v2 must not change it. */
export function visibleSections(doc: ResumeDocument): string[] {
  const filled: Record<string, boolean> = {
    summary: doc.summary.trim() !== "",
    experience: doc.experience.length > 0,
    education: doc.education.length > 0,
    projects: doc.projects.length > 0,
    skills: doc.skills.some((group) => group.items.length > 0),
    certifications: doc.certifications.length > 0,
    extracurriculars: doc.extracurriculars.some(
      (item) => item.organization.trim() || item.role?.trim() || item.bullets.some((b) => b.trim()),
    ),
    additional: doc.additional.entries.some(
      (item) =>
        item.title.trim() ||
        item.subtitle?.trim() ||
        item.date?.trim() ||
        item.bullets.some((b) => b.trim()),
    ),
    references: doc.references.length > 0,
    languages: doc.languages.length > 0,
    interests: doc.interests.length > 0,
  };
  return doc.sectionOrder.filter((id) => (doc.sectionVisibility[id] ?? true) && filled[id]);
}

export function buildSampleDocument(): ResumeDocument {
  const doc = createEmptyDocument();
  doc.contact = {
    name: "Jordan Ellis",
    headline: "Product Designer",
    email: "jordan.ellis@example.com",
    phone: "(512) 555-0148",
    location: "Austin, TX",
  };
  doc.summary =
    "Product designer with eight years of experience in B2B software. I turn research findings into interfaces that support real workflows, and I keep design systems small enough for a team to maintain.";
  doc.experience = [
    {
      id: "sample-exp-1",
      role: "Senior Product Designer",
      company: "Northwind Labs",
      location: "Austin, TX",
      startDate: "Mar 2021",
      isCurrent: true,
      bullets: [
        "Redesigned onboarding around three core tasks, raising week-one activation from 34% to 52%.",
        "Built a 120-component design system now used by four product teams.",
        "Ran quarterly usability sessions with customers and turned findings into roadmap items.",
      ],
    },
    {
      id: "sample-exp-2",
      role: "Product Designer",
      company: "Brightpath",
      location: "Seattle, WA",
      startDate: "Jun 2017",
      endDate: "Feb 2021",
      isCurrent: false,
      bullets: [
        "Shipped a mobile checkout flow that added $4.2M in annual recurring revenue.",
        "Partnered with two engineers to cut release QA time by a third.",
      ],
    },
  ];
  doc.education = [
    {
      id: "sample-edu-1",
      school: "University of Washington",
      degree: "BDes, Interaction Design",
      startDate: "2013",
      endDate: "2017",
      isCurrent: false,
      bullets: [],
    },
  ];
  doc.projects = [
    {
      id: "sample-project-1",
      name: "Field Notes",
      description:
        "An open-source research repository for small product teams. Built the interface and wrote the setup guide.",
      link: "https://github.com/example/field-notes",
      bullets: [],
    },
  ];
  doc.skills = [
    {
      id: "sample-skill-1",
      category: "Design",
      items: ["Design systems", "Prototyping", "Interaction design", "Accessibility"],
    },
    {
      id: "sample-skill-2",
      category: "Research",
      items: ["Usability testing", "Interviews", "Survey design"],
    },
  ];
  doc.languages = ["English (native)", "Spanish (professional)"];
  return doc;
}
