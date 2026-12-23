import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import type { SectionRole } from "@/lib/model";

export type FileRole = SectionRole | "contact";

/** Headings used on resumes, in English and Malay. Only letters are compared. */
const HEADINGS: Record<FileRole, string> = {
  contact: `contact, contacts, contact me, contact details, contact information, personal details, personal information,
    personal particulars, personal data, maklumat peribadi, butiran peribadi, hubungi`,
  summary: `summary, profile, objective, career objective, professional summary, professional profile, executive summary,
    career summary, personal statement, personal profile, about, about me, overview, career profile, summary of qualifications,
    ringkasan, ringkasan profesional, ringkasan kerjaya, objektif, objektif kerjaya, profil, tentang saya, mengenai saya`,
  achievements: `achievements, key achievements, career highlights, highlights, selected achievements, accomplishments,
    key accomplishments, pencapaian, pencapaian utama`,
  experience: `experience, work experience, working experience, professional experience, employment, employment history,
    work history, career history, relevant experience, internship, internships, internship experience, industrial training,
    experience and internships, professional background, pengalaman, pengalaman kerja, pengalaman bekerja, pekerjaan,
    sejarah pekerjaan, latihan industri`,
  engagements: `engagements, selected engagements, key engagements, client engagements, selected clients, audit engagements`,
  education: `education, academic background, academic qualification, academic qualifications, education and training,
    educational background, academic history, education background, qualifications, academics, pendidikan,
    latar belakang pendidikan, kelayakan akademik, kelulusan, kelulusan akademik`,
  projects: `projects, personal projects, academic projects, selected projects, key projects, side projects, project experience,
    final year project, university projects, projek, projek akademik, projek tahun akhir`,
  skills: `skills, technical skills, key skills, core skills, core competencies, competencies, areas of expertise, expertise,
    skills and tools, technologies, technical expertise, technical proficiency, professional skills, skills summary,
    additional skills, soft skills, hard skills, skills and abilities, skills and interests, kemahiran, kemahiran teknikal,
    kemahiran utama, kepakaran`,
  systems: `systems, software, tools, hr systems, computer skills, software skills, it skills, kemahiran komputer`,
  certifications: `certifications, certification, certificates, licenses and certifications, licences and certifications,
    professional qualifications, professional certifications, professional memberships, memberships, affiliations,
    professional affiliations, courses, courses and certifications, training, trainings, training and certifications,
    professional development, certifications and training, certifications and licenses, sijil, sijil profesional, pensijilan, keahlian`,
  activities: `activities, extracurricular, extracurriculars, extracurricular activities, extra curricular activities,
    cocurricular activities, co curricular activities, leadership, leadership experience, leadership and activities,
    volunteering, volunteer, volunteer experience, volunteer work, voluntary work, community involvement, community service,
    involvement, kokurikulum, aktiviti, aktiviti kokurikulum, sukarelawan, kegiatan kokurikulum`,
  awards: `awards, honors, honours, awards and honors, honors and awards, awards and honours, honours and awards,
    awards and achievements, achievements and awards, scholarships, scholarships and awards, recognition, anugerah, anugerah dan pencapaian`,
  languages: `languages, language, language skills, language proficiency, languages spoken, bahasa, penguasaan bahasa, kemahiran bahasa`,
  interests: `interests, hobbies, hobbies and interests, interests and hobbies, personal interests, minat, hobi, minat dan hobi`,
  references: `references, reference, referees, referee, rujukan`,
  custom: `publications, selected publications, research, research experience, research interests, coursework, relevant coursework,
    speaking, conference talks, conferences, patents, presentations, additional information, additional, others, other information,
    availability, maklumat tambahan, lain lain, penerbitan`,
};

/** For headings with words of their own: "Banking Experience", "Tools I use". */
const LOOSE: [RegExp, FileRole][] = [
  [/\b(?:volunteer\w*|leadership|activit\w+|curricular|kokurikulum)\b/i, "activities"],
  [/\b(?:experience|employment|internships?|career history|pengalaman|pekerjaan)\b/i, "experience"],
  [/\b(?:education\w*|academic|pendidikan)\b/i, "education"],
  [/\b(?:projects?|projek)\b/i, "projects"],
  [/\b(?:certificat\w+|licen[cs]es?|memberships?|sijil|courses|trainings?)\b/i, "certifications"],
  [/\b(?:skills?|competenc\w+|proficienc\w+|expertise|technolog\w+|kemahiran)\b/i, "skills"],
  [/\b(?:awards?|hono(?:u)?rs|scholarships?|anugerah)\b/i, "awards"],
  [/\b(?:achievements?|highlights|pencapaian)\b/i, "achievements"],
  [/\b(?:languages?|bahasa)\b/i, "languages"],
  [/\b(?:interests|hobbies|hobi|minat)\b/i, "interests"],
  [/\b(?:referees?|references?|rujukan)\b/i, "references"],
  [/\b(?:summary|profile|objective|ringkasan|objektif)\b/i, "summary"],
];

const key = (text: string) =>
  text.toLowerCase().replace(/&/g, "and").normalize("NFKD").replace(/[^a-z]/g, "");

let known: Map<string, FileRole> | undefined;

/** The section a line is a known heading for, whatever its case or spacing. */
export function headingRole(text: string): FileRole | undefined {
  if (text.length > 60 || /\d/.test(text)) return undefined;
  if (!known) {
    known = new Map();
    for (const pack of Object.values(DISCIPLINE_PACKS)) {
      for (const recipe of Object.values(pack.recipes)) {
        for (const { role, title } of recipe) known.set(key(title), role);
      }
    }
    for (const [role, names] of Object.entries(HEADINGS)) {
      for (const name of names.split(",")) known.set(key(name), role as FileRole);
    }
  }
  return known.get(key(text));
}

/** A guess from single words, for a line that already looks like a heading. */
export function looseHeadingRole(text: string): FileRole | undefined {
  return LOOSE.find(([pattern]) => pattern.test(text))?.[1];
}
