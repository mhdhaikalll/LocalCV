import { isPresentWord, MONTH_NAMES, parseDate, type DateValue } from "@/lib/model";

// ---- Dates ----

const MONTH = `(?:${MONTH_NAMES.join("|")})\\.?`;
const YEAR = "(?:19|20)\\d{2}";
// Not across a wide gap: "Block 1" beside "Jan 2023" is not the 1st of January.
const DAY = "(?:\\d{1,2}(?:st|nd|rd|th)? +)?";
const DATE = `(?:${DAY}${MONTH},?\\s*(?:${YEAR}|['’]\\d{2})|(?:\\d{1,2}[/.])?\\d{1,2}[/.-]${YEAR}|${YEAR}[/.-](?:0[1-9]|1[0-2])(?!\\d)|${YEAR})`;
const TO = "\\s*(?:-|–|—|−|~|→|\\bto\\b|\\buntil\\b|\\btill\\b|\\bhingga\\b|\\bsehingga\\b)\\s*";
const NOW = "(?:present|current|now|ongoing|today|sekarang|kini|to date)";
const EXPECTED = "(?:(?:expected|graduated|graduating|graduation|completed|class of|jangkaan)(?: in)?:?\\s+)?";
const RANGE_RE = new RegExp(`(?<![\\p{L}\\d])(${DATE}|${DAY}${MONTH})${TO}(${EXPECTED}${DATE}|${NOW})(?![\\p{L}\\d])`, "iu");
const OPEN_RE = new RegExp(`(?<![\\p{L}\\d])(?:since\\s+(${DATE})|(${DATE})\\s*(?:onwards|[-–—]\\s*$))`, "iu");
const SINGLE_RE = new RegExp(`(?<![\\p{L}\\d./-])(${EXPECTED}${DATE})(?![\\p{L}\\d]|[/.-]\\d)`, "giu");

export interface FoundDate {
  start?: DateValue;
  end?: DateValue;
  current: boolean;
  /** The text without the date and the brackets or commas that held it. */
  rest: string;
  range: boolean;
}

/** The year and month are read past "Expected", which stays in the text. */
function clean(text: string): DateValue {
  const own = text.trim().replace(/^\d{1,2}(?:st|nd|rd|th)?\s+(?=\p{L})/iu, "").replace(/\s+/g, " ");
  return { ...parseDate(own.replace(new RegExp(`^${EXPECTED}`, "i"), "")), text: own };
}

function without(text: string, at: number, length: number): string {
  const before = text.slice(0, at).replace(/[\s,;:|·•([–—-]+$/u, "");
  const after = text.slice(at + length).replace(/^[\s,;:|·•)\]–—-]+/u, "");
  const wide = /\t/.test(text.slice(before.length, text.length - after.length));
  return before && after ? `${before}${wide ? "\t" : " | "}${after}` : before || after;
}

/**
 * The date of a job or course. A single year only counts at the edge of the line
 * or behind a separator, since "Audited the 2019 accounts" is not dated 2019.
 */
export function findDate(text: string): FoundDate | null {
  const range = text.match(RANGE_RE);
  if (range) {
    const current = isPresentWord(range[2]) || /^to date$/i.test(range[2].trim());
    const end = current ? undefined : clean(range[2]);
    let start = clean(range[1]);
    // "Jun – Sep 2017"
    if (start.year === undefined && end?.year) start = clean(`${range[1].trim()} ${end.year}`);
    return { start, ...(end ? { end } : {}), current, rest: without(text, range.index!, range[0].length), range: true };
  }
  const open = text.match(OPEN_RE);
  if (open) {
    return { start: clean(open[1] ?? open[2]), current: true, rest: without(text, open.index!, open[0].length), range: true };
  }
  for (const match of text.matchAll(SINGLE_RE)) {
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    const edge = !/[\p{L}\p{N}]/u.test(before) || !/[\p{L}\p{N}]/u.test(after);
    if (!edge && !(/[\t|,(·•–—]\s*$/u.test(before) && /^\s*[\t|,)·•–—]/u.test(after))) continue;
    // "in 2019" ends a sentence rather than dating a job.
    if (/\b(?:in|of|by|since|for|from|the|dalam|pada|tahun)\s+$/i.test(before)) continue;
    return { end: clean(match[1]), current: false, rest: without(text, match.index, match[0].length), range: false };
  }
  return null;
}

// ---- Places ----

const PLACES = new Set(
  `malaysia, selangor, johor, kedah, kelantan, melaka, malacca, negeri sembilan, pahang, perak, perlis, penang, pulau pinang,
  sabah, sarawak, terengganu, kuala lumpur, wilayah persekutuan, wp kuala lumpur, w.p. kuala lumpur, putrajaya, labuan, kl, shah alam, petaling jaya, pj, subang jaya, subang,
  klang, cyberjaya, puchong, kajang, bangi, bandar baru bangi, sepang, seri kembangan, ampang, cheras, rawang, damansara, george town, georgetown, butterworth,
  bayan lepas, bukit mertajam, prai, perai, seberang perai, simpang ampat, nibong tebal, batu kawan, ipoh, teluk intan, lumut, manjung, senai, skudai, segamat, pontian,
  semenyih, balakong, gombak, selayang, bukit jalil, kemaman, kerteh, gebeng, bentong, raub, langkawi, lahad datu, keningau, kota samarahan, taiping, johor bahru, jb, kluang, batu pahat, muar, kulai, pasir gudang, iskandar puteri,
  seremban, nilai, port dickson, kuantan, temerloh, kota bharu, kuala terengganu, alor setar, sungai petani, kulim, kangar, kota kinabalu,
  sandakan, tawau, kuching, miri, sibu, bintulu, bangsar, mont kiara, kepong,
  singapore, indonesia, jakarta, surabaya, bandung, thailand, bangkok, vietnam, ho chi minh city, hanoi, philippines, manila, brunei,
  bandar seri begawan, cambodia, phnom penh, myanmar, yangon, laos, china, beijing, shanghai, shenzhen, guangzhou, hong kong, taiwan, taipei, japan, tokyo, osaka,
  south korea, korea, seoul, india, mumbai, bangalore, bengaluru, delhi, new delhi, chennai, hyderabad, pune, pakistan, karachi, lahore,
  bangladesh, dhaka, sri lanka, colombo, nepal, united arab emirates, uae, dubai, abu dhabi, qatar, doha, saudi arabia, riyadh, jeddah, egypt, cairo,
  turkey, istanbul, australia, sydney, melbourne, brisbane, perth, adelaide, new zealand, auckland, wellington, united kingdom, uk, england, scotland, wales, london,
  manchester, birmingham, leeds, edinburgh, glasgow, ireland, dublin, france, paris, germany, berlin, munich, frankfurt, hamburg, netherlands,
  amsterdam, belgium, brussels, switzerland, zurich, geneva, spain, madrid, barcelona, italy, rome, milan, portugal, lisbon, sweden,
  stockholm, norway, oslo, denmark, copenhagen, finland, helsinki, poland, warsaw, austria, vienna, united states, united states of america, usa, us, new york,
  san francisco, los angeles, seattle, austin, boston, chicago, canada, toronto, vancouver, montreal, mexico, brazil, nigeria,
  lagos, kenya, nairobi, south africa, cape town, johannesburg, remote, hybrid`
    .split(",")
    .map((place) => place.trim()),
);

const tidyPlace = (text: string) => text.trim().toLowerCase().replace(/^\d{5}\s+/, "").replace(/\s*\((?:remote|hybrid|on-?site)\)$/, "").replace(/\.$/, "");
const knownPlace = (text: string) => PLACES.has(tidyPlace(text));

/**
 * "Shah Alam, Selangor", "Austin, TX", "Remote". An unknown name before a known
 * place could be a town or an employer ("Grab, Penang"), so the caller says
 * whether that counts.
 */
export function isPlace(text: string, townAllowed: boolean): boolean {
  const parts = text.split(",").map((part) => part.trim());
  if (parts.length > 4 || parts.some((part) => !part || part.split(/\s+/).length > 5)) return false;
  const last = parts[parts.length - 1];
  if (parts.length === 2 && /^[A-Z]{2}(?:\s\d{5})?$/.test(last)) return townAllowed || !isOrganisation(parts[0]);
  return knownPlace(last) && parts.slice(0, -1).every((part) => knownPlace(part) || (townAllowed && !isOrganisation(part)));
}

/** Split a place off the end: "Acme Sdn Bhd, Ipoh, Perak". */
export function splitPlace(text: string): { rest: string; place: string } {
  const parts = text.split(",").map((part) => part.trim());
  let from = parts.length;
  while (from > 1 && (knownPlace(parts[from - 1]) || (from === parts.length && /^[A-Z]{2}$/.test(parts[from - 1])))) from--;
  if (from === parts.length) return { rest: text, place: "" };
  // The town before a known state, when what is left still names something.
  if (from > 1 && from === parts.length - 1 && !isOrganisation(parts[from - 1]) && !isRole(parts[0]) && !isDegree(parts[0]) && parts[from - 1].split(/\s+/).length <= 3) from--;
  return { rest: parts.slice(0, from).join(", "), place: parts.slice(from).join(", ") };
}

// ---- Names of jobs, employers, degrees and schools ----

const ROLE = /\b(?:accountant|accounts?|administrator|admin|advis[eo]r|agent|analyst|architect|articled|assistant|associate|auditor|barista|bookkeeper|buyer|captain|cashier|chairman|chairperson|chief|clerk|coach|committee|consultant|controller|coordinator|designer|developer|devops|director|driver|editor|engineer|executive|facilitator|founder|freelancer?|generalist|head|intern|internship|instructor|journalist|lead|leader|lecturer|manager|member|mentor|nurse|officer|operator|owner|partner|planner|president|producer|programmer|receptionist|recruiter|representative|researcher|scientist|secretary|specialist|strategist|supervisor|support|teacher|technician|tester|trainee|trainer|treasurer|tutor|vice president|volunteer|writer|c[efot]o|chro|eksekutif|pengurus|pegawai|pembantu|penolong|kerani|jurutera|akauntan|juruaudit|guru|pelatih|pensyarah|penyelia|juruteknik|ketua|setiausaha|bendahari|pengerusi|sukarelawan)\b/i;
const ORGANISATION = /\b(?:sdn\.?|bhd\.?|berhad|plt|llp|llc|ltd|limited|inc|incorporated|corp|corporation|plc|gmbh|pte|group|holdings?|partners|company|co\.|bank|agency|studio|studios|solutions|technologies|systems|services|consulting|consultancy|industries|manufacturing|enterprise|enterprises|ventures|foundation|association|society|club|council|ministry|department|hospital|hotel|clinic|kementerian|jabatan|majlis|syarikat|persatuan|kelab|kedai|kilang|yayasan|pertubuhan|restoran|deloitte|pwc|kpmg|ey|ernst|maybank|petronas|cimb|grab|shopee)\b|& co\b/i;
const DEGREE = /\b(?:bachelor|master|masters|doctor|doctorate|ph\.?d|b\.?sc|m\.?sc|b\.?a|m\.?a|b\.?eng|m\.?eng|bba|mba|bcom|b\.?acc|llb|diploma|degree|foundation in|foundation studies|a[- ]levels?|o[- ]levels?|igcse|spm|stpm|stam|pt3|matriculation|certificate|associate of|ijazah|sarjana|sarjana muda|asasi|matrikulasi|sijil|minor in|major in|hons?|honours)\b/i;
const SCHOOL = /\b(?:university|universiti|college|kolej|institute?|institut|school|sekolah|smk|smjk|sbp|mrsm|polytechnic|politeknik|academy|akademi|faculty|campus|uitm|utm|usm|ukm|upm|uum|um|utar|taylor'?s|sunway|monash)\b/i;

export const isRole = (text: string) => ROLE.test(text);
export const isOrganisation = (text: string) => ORGANISATION.test(text);
export const isDegree = (text: string) => DEGREE.test(text);
export const isSchool = (text: string) => SCHOOL.test(text);

/** Above zero when it reads as a role or degree, below when as an employer or school. */
export function titleScore(text: string, education: boolean): number {
  const [title, holder] = education ? [isDegree(text), isSchool(text)] : [isRole(text), isOrganisation(text) || isSchool(text)];
  return Number(title) - Number(holder);
}

// ---- Contact details ----

export const EMAIL_RE = /[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}/u;
export const PHONE_RE = /(?<![\d/])(?:\(?\+\s?\d{1,3}\)?[\s.-]*)?(?:\(\d{1,4}\)[\s.-]*)?\d(?:[\s.-]?\d){6,11}(?!\d)/;
export const URL_RE = /(?<![@\w.])(?:https?:\/\/[^\s,|<>)\]]+|(?:www\.)?(?:[a-z\d-]+\.)+(?:com|net|org|io|dev|me|my|co|app|ai|edu|gov|info|page|site|tech|xyz|sg|uk)(?:\.[a-z]{2})?(?:\/[^\s,|<>)\]]*)?)(?![\w@])/i;
