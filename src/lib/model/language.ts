import { z } from "zod";

/** The language of what the app itself prints: headings, labels, month names. */
export const LANGUAGES = ["en", "ms"] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof LanguageSchema>;

/**
 * Malay for every heading the app gives a section. Each is different, so a
 * heading can be turned back into the one it came from.
 */
export const MALAY_HEADINGS: Record<string, string> = {
  Summary: "Ringkasan",
  "Key Achievements": "Pencapaian Utama",
  Experience: "Pengalaman Kerja",
  "Internships & Experience": "Latihan Industri & Pengalaman",
  Education: "Pendidikan",
  Projects: "Projek",
  "Selected Projects": "Projek Terpilih",
  "Design & Final Year Projects": "Projek Reka Bentuk & Tahun Akhir",
  "Projects & Labs": "Projek & Makmal",
  Campaigns: "Kempen",
  "Selected Campaigns": "Kempen Terpilih",
  Skills: "Kemahiran",
  "Technical Skills": "Kemahiran Teknikal",
  "Core Competencies": "Kecekapan Teras",
  "HR Skills & Systems": "Kemahiran & Sistem Sumber Manusia",
  "Accounting Skills & Systems": "Kemahiran & Sistem Perakaunan",
  "Skills & Systems": "Kemahiran & Sistem",
  "Marketing Skills & Tools": "Kemahiran & Alat Pemasaran",
  "HR Systems": "Sistem Sumber Manusia",
  "Payroll & HR Systems": "Sistem Gaji & Sumber Manusia",
  "Recruitment Systems": "Sistem Pengambilan Pekerja",
  Certifications: "Pensijilan",
  "Certifications & Memberships": "Pensijilan & Keahlian",
  "Professional Qualification Progress": "Kemajuan Kelayakan Profesional",
  "Professional Qualifications": "Kelayakan Profesional",
  "Professional Qualifications & Memberships": "Kelayakan & Keahlian Profesional",
  "Registration & Certifications": "Pendaftaran & Pensijilan",
  "Selected Engagements": "Tugasan Audit Terpilih",
  "Audit Engagements": "Tugasan Audit",
  "Leadership & Activities": "Kepimpinan & Aktiviti",
  Activities: "Aktiviti",
  "Extracurricular Activities": "Aktiviti Kokurikulum",
  Awards: "Anugerah",
  Languages: "Bahasa",
  Interests: "Minat",
  References: "Rujukan",
  "Custom section": "Bahagian Tambahan",
  "Custom text": "Teks Tambahan",
};

/** Malay for the labels of an entry's facts. */
export const MALAY_LABELS: Record<string, string> = {
  "Field of study": "Bidang pengajian",
  CGPA: "PNGK",
  GPA: "PNG",
  Honours: "Kepujian",
  "Tech stack": "Teknologi",
  "Team size": "Saiz pasukan",
  Scale: "Skala",
  Repository: "Repositori",
  "Data volume": "Jumlah data",
  "Users supported": "Pengguna disokong",
  "Sites or devices": "Lokasi atau peranti",
  Environment: "Persekitaran",
  "Tools used": "Alat digunakan",
  "Headcount supported": "Bilangan pekerja disokong",
  "Sites or countries": "Lokasi atau negara",
  "HRIS used": "Sistem HR",
  "Employee groups": "Kumpulan pekerja",
  "Roles filled": "Jawatan diisi",
  "Hiring areas": "Bidang pengambilan",
  "Recruitment system": "Sistem pengambilan",
  "Employees on payroll": "Pekerja dalam gaji",
  "Entities or countries": "Entiti atau negara",
  "Payroll system": "Sistem gaji",
  "Members or participants": "Ahli atau peserta",
  Industry: "Industri",
  "Revenue or portfolio size": "Hasil atau saiz portfolio",
  "Reporting standard": "Piawaian pelaporan",
  "ERP or software": "ERP atau perisian",
  "Client industry": "Industri klien",
  "Client industries": "Industri klien",
  "Client size": "Saiz klien",
  "Largest client": "Klien terbesar",
  "Audit software": "Perisian audit",
  "Entities or clients": "Entiti atau klien",
  "Taxes covered": "Cukai dikendalikan",
  "Tax software": "Perisian cukai",
  Entities: "Entiti",
  Budget: "Bajet",
  Channels: "Saluran",
  Market: "Pasaran",
  Tools: "Alat",
  Result: "Hasil",
  "Project value": "Nilai projek",
  "Site or plant": "Tapak atau kilang",
  Standards: "Piawaian",
  "Software used": "Perisian digunakan",
  Role: "Peranan",
};

const lookUp = (table: Record<string, string>) => {
  const byKey = new Map(Object.entries(table).map(([en, ms]) => [en.toLowerCase(), ms]));
  return (text: string) => byKey.get(text.trim().toLowerCase());
};
const malayHeading = lookUp(MALAY_HEADINGS);
const malayLabel = lookUp(MALAY_LABELS);
const englishHeading = lookUp(
  Object.fromEntries(Object.entries(MALAY_HEADINGS).map(([en, ms]) => [ms, en])),
);

/** One of our own headings in a language. Anything else is the user's, and stays. */
export function headingIn(language: Language, title: string): string {
  const english = englishHeading(title) ?? title;
  return language === "ms" ? (malayHeading(english) ?? title) : english;
}

export function labelIn(language: Language, label: string): string {
  return language === "ms" ? (malayLabel(label) ?? label) : label;
}

export const PRESENT: Record<Language, string> = { en: "Present", ms: "Kini" };
