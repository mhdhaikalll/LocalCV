import {
  ContactSchema,
  fromPlain,
  type Contact,
  type Credential,
  type Reference,
  type Section,
  type SectionKind,
  type SkillGroup,
} from "@/lib/model";
import { uuid } from "@/lib/uuid";
import { fromCapitals, isUpper, type Block } from "./blocks";
import { findStarts, readEntries, type EntryFixes } from "./entries";
import { headingRole, looseHeadingRole, type FileRole } from "./headings";
import { EMAIL_RE, findDate, isDegree, isOrganisation, isPlace, isRole, isSchool, PHONE_RE, URL_RE } from "./words";

/** One section as found in the file. Kept with its lines, so its role can be changed. */
export interface FoundSection extends EntryFixes {
  id: string;
  role: FileRole | "skip";
  title: string;
  blocks: Block[];
}

export interface FoundResume {
  contact: Contact;
  sections: FoundSection[];
  /** Lines that fit nowhere. Shown, and kept in a hidden section. */
  leftover: string[];
}

export const KIND_OF_ROLE: Record<Exclude<FileRole, "contact">, SectionKind> = {
  summary: "text",
  achievements: "text",
  experience: "entries",
  engagements: "entries",
  education: "entries",
  projects: "entries",
  activities: "entries",
  awards: "entries",
  custom: "entries",
  skills: "skills",
  systems: "skills",
  certifications: "credentials",
  languages: "list",
  interests: "list",
  references: "references",
};

// ---- Sections ----

/** The size most of the text is set in. */
function bodySize(blocks: Block[]): number {
  const amount = new Map<number, number>();
  for (const { size, text } of blocks) amount.set(size, (amount.get(size) ?? 0) + text.length);
  return [...amount].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

const isHeadingStyle = (block: Block) => /^heading/i.test(block.style ?? "");

/** Which blocks of a column are section headings, and what for. */
function findHeadings(blocks: Block[], body: number): Map<number, FileRole> {
  const candidates = blocks.flatMap((block, i) => {
    const role = block.bullet && !isHeadingStyle(block) ? undefined : headingRole(block.text);
    return role && !block.text.includes("\t") ? [{ i, block, role }] : [];
  });
  const stands = (block: Block) => block.bold || isUpper(block.text) || block.size > body * 1.08 || isHeadingStyle(block);
  const strong = candidates.filter(({ block }) => stands(block));
  const pool = strong.length ? strong : candidates;
  const sizes = pool.map(({ block }) => block.size).sort((a, b) => a - b);
  const size = sizes[Math.floor(sizes.length / 2)] ?? 0;
  const upper = pool.filter(({ block }) => isUpper(block.text)).length > pool.length / 2;
  // "Languages" can also be a group of skills, set smaller than a real heading.
  const accepted = pool.filter(({ block }) => block.size >= size * 0.93 && (!upper || isUpper(block.text)));
  const found = new Map(accepted.map(({ i, role }) => [i, role]));
  if (accepted.length < 2 || !strong.length) return found;

  // Headings in the person's own words look like the known ones, with as much space above.
  const model = accepted[0].block;
  const gaps = accepted.map(({ block }) => block.gap).sort((a, b) => a - b);
  const space = gaps[Math.floor(gaps.length / 2)] * 0.85;
  const alike = blocks.flatMap((block, i) =>
    !found.has(i) && !block.bullet && block.text.length < 50 && !/[\t\d.:|]/.test(block.text) &&
    Math.abs(block.size - size) < 0.3 && block.bold === model.bold && isUpper(block.text) === upper &&
    block.style === model.style && block.spans.length === model.spans.length && stands(block) &&
    block.gap >= space && !isDegree(block.text) && !isOrganisation(block.text) && !isSchool(block.text) && !isRole(block.text)
      ? [i]
      : [],
  );
  // A job title set the same way comes straight after a heading.
  if (!isHeadingStyle(model) && alike.some((i) => found.has(i - 1) || alike.includes(i - 1))) return found;
  for (const i of alike) if (i > accepted[0].i || isHeadingStyle(model)) found.set(i, looseHeadingRole(blocks[i].text) ?? "custom");
  return found;
}

/**
 * Some files draw their bullets or leave them out, so a list shows only as an
 * indent. Counted per section, against its own left edge.
 */
function markIndented(blocks: Block[], headings: Set<number>): void {
  const shared = new Map<number, number>();
  for (const { x } of blocks) shared.set(Math.round(x), (shared.get(Math.round(x)) ?? 0) + 1);
  let from = 0;
  for (let to = 0; to <= blocks.length; to++) {
    if (to < blocks.length && !headings.has(to)) continue;
    const section = blocks.slice(from, to);
    // Dates in the margin are not where the text starts.
    const texts = section.filter(({ text }) => !/^\S*\s?(?:19|20)\d{2}/.test(text));
    const edge = Math.min(...(texts.length ? texts : section).map(({ x }) => x));
    // A section that is nothing but a list has no text at the edge to compare with.
    const onlyList = from > 0 && section.every((block) => block.x === section[0].x && !block.bold && !findDate(block.text)?.range);
    const left = onlyList ? Math.min(edge, blocks[from - 1].x) : edge;
    if (!section.some(({ bullet }) => bullet)) {
      for (const [i, block] of section.entries()) {
        const indent = block.x - left;
        // One item is enough when it is under another point.
        const listed = shared.get(Math.round(block.x))! > 1 || (i > 0 && section[i - 1].bullet > 0 && block.x > section[i - 1].x);
        if (indent > 5 && indent < 45 && !block.bold && !findDate(block.text)?.range && listed) block.bullet = 1;
      }
    }
    from = to + 1;
  }
}

/** Text above the first heading of each column, then each section in file order. */
function splitSections(streams: Block[][]): { opening: Block[]; sections: FoundSection[] } {
  const body = bodySize(streams.flat());
  const opening: Block[] = [];
  const sections: FoundSection[] = [];
  for (const blocks of streams) {
    const headings = findHeadings(blocks, body);
    let current: FoundSection | undefined;
    markIndented(blocks, new Set(headings.keys()));
    blocks.forEach((block, i) => {
      const role = headings.get(i);
      if (role) {
        const title = fromCapitals(block.text.replace(/\s*:$/, "")).slice(0, 60);
        current = sections.find((other) => other.role === role && other.title === title);
        if (!current) sections.push((current = { id: uuid(), role, title, blocks: [] }));
      } else if (current) current.blocks.push(block);
      else opening.push(block);
    });
  }
  return { opening, sections: sections.filter(({ blocks }) => blocks.length) };
}

// ---- Contact ----

const DOCUMENT_TITLE = /^(?:resume|résumé|curriculum vitae|cv)$/i;
const LABEL = /^(e-?mail|emel|phone|tel(?:ephone|efon)?|mobile|hand ?phone|h\/?p|contact(?: no\.?| number)?|whatsapp|address|alamat|location|lokasi|linkedin|github|website|web|portfolio|name|nama)\s*(?:no\.?)?\s*(?::|\.\s)\s*/i;

function readContact(blocks: Block[], everything: Block[]): { contact: Contact; summary: Block[]; leftover: string[] } {
  const contact = ContactSchema.parse({});
  const summary: Block[] = [];
  const leftover: string[] = [];
  const isDetail = (text: string) => EMAIL_RE.test(text) || URL_RE.test(text) || PHONE_RE.test(text);

  const named = blocks.filter((block) => {
    const text = block.text.split("\t")[0];
    return !DOCUMENT_TITLE.test(text) && !isDetail(text) && !LABEL.test(text) && text.length < 60 && !headingRole(text);
  });
  const biggest = Math.max(0, ...named.map(({ size }) => size));
  const nameBlock = named.find(({ size }) => size === biggest);
  const pairs: [label: string, text: string][] = [];
  const paired = new Set<Block>();
  for (const block of blocks) {
    if (DOCUMENT_TITLE.test(block.text)) continue;
    if (block !== nameBlock && !isDetail(block.text) && block.text.split(/\s+/).length > 14) {
      summary.push(block);
      paired.add(block);
      continue;
    }
    const pieces = block.text.split(/\t|\s*[|•·●]\s*/).map((piece) => piece.trim()).filter(Boolean);
    pieces.forEach((piece, i) => {
      if (block === nameBlock && i === 0) {
        contact.name = piece.replace(/^(?:name|nama)\s*:\s*/i, "");
        return;
      }
      const label = piece.match(LABEL);
      pairs.push([label?.[1].toLowerCase() ?? "", label ? piece.slice(label[0].length).trim() : piece]);
    });
  }

  const takeUrl = (url: string) => {
    const tidy = url.replace(/[.,;)]+$/, "");
    if (/linkedin\.com/i.test(tidy)) contact.linkedin ||= tidy;
    else if (/github\.com/i.test(tidy)) contact.github ||= tidy;
    else if (/^mailto:/i.test(tidy)) contact.email ||= tidy.slice(7).split("?")[0];
    else if (!/^tel:/i.test(tidy)) contact.website ||= tidy;
  };

  for (const [label, original] of pairs) {
    let text = original;
    const email = text.match(EMAIL_RE)?.[0];
    if (email) {
      contact.email ||= email;
      text = text.replace(email, " ");
    }
    for (let url = text.match(URL_RE)?.[0]; url; url = text.match(URL_RE)?.[0]) {
      takeUrl(url);
      text = text.replace(url, " ");
    }
    const phone = text.match(PHONE_RE)?.[0];
    if (phone && !/address|alamat/.test(label)) {
      if (!contact.phone) contact.phone = phone.trim();
      else leftover.push(phone.trim());
      text = text.replace(phone, " ");
    }
    text = text.replace(/^[\s,;:/()-]+|[\s,;:/()-]+$/g, "").replace(/\s+/g, " ");
    if (!/\p{L}/u.test(text) || text === contact.name) continue;
    if (/^(?:linkedin|github|website|portfolio|e-?mail|phone)$/i.test(text)) continue;
    if (!contact.location && (/address|alamat|location|lokasi/.test(label) || isPlace(text, true) || /\b\d{5}\b/.test(text))) contact.location = text;
    else if (!contact.headline && contact.name && !/[\d:]/.test(text) && text.split(" ").length <= 10 && !label) contact.headline = text;
    else leftover.push(text);
  }

  for (const url of blocks.flatMap((block) => block.links)) takeUrl(url);
  // Contact details are sometimes at the end, or inside another column.
  const all = everything.map(({ text }) => text).join("\n");
  contact.email ||= all.match(EMAIL_RE)?.[0] ?? "";
  contact.linkedin ||= all.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s,|)]+/i)?.[0] ?? "";
  return { contact, summary, leftover };
}

export function recognise(streams: Block[][]): FoundResume {
  const { opening, sections } = splitSections(streams);
  const details = sections.filter(({ role }) => role === "contact");
  const others = sections.filter(({ role }) => role !== "contact");
  const { contact, summary, leftover } = readContact([...opening, ...details.flatMap(({ blocks }) => blocks)], streams.flat());
  if (summary.length) {
    const own = others.find(({ role }) => role === "summary");
    if (own) own.blocks.unshift(...summary);
    else others.unshift({ id: uuid(), role: "summary", title: "Summary", blocks: summary });
  }
  return { contact, sections: others, leftover };
}

// ---- What is in a section ----

/** Split a list, but not inside brackets: "Excel (pivot tables, macros), SAP". */
function splitList(text: string): string[] {
  const out = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth++;
    else if (char === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;|•·\t]/.test(char)) out.push("");
    else out[out.length - 1] += char;
  }
  return out.map((item) => item.trim().replace(/\.$/, "")).filter(Boolean);
}

const skillsOf = (text: string) => splitList(text).map((item) => ({ id: uuid(), text: item }));

function readSkills(blocks: Block[]): SkillGroup[] {
  const groups: SkillGroup[] = [];
  const add = (title: string, text: string) => groups.push({ id: uuid(), title, skills: skillsOf(text) });
  const mixed = blocks.some((block) => block.bold) && blocks.some((block) => !block.bold);
  for (const block of blocks) {
    const labelled = block.text.match(/^([^:,;\t]{2,50}?)\s*:\s*(.*)$/);
    const [lead, ...rest] = block.spans;
    if (labelled) add(labelled[1], labelled[2]);
    else if (lead.bold && rest.length && !block.bold && !/[,;]/.test(lead.text)) add(lead.text.replace(/[\s:–—-]+$/, "").trim(), rest.map((span) => span.text).join("").replace(/^[\s:–—-]+/, ""));
    else if (mixed && block.bold && !/[,;]/.test(block.text)) add(block.text, "");
    else if (groups.length) groups[groups.length - 1].skills.push(...skillsOf(block.text));
    else add("", block.text);
  }
  return groups.filter((group) => group.title || group.skills.length);
}

function readCredentials(blocks: Block[]): Credential[] {
  const out: Credential[] = [];
  const styled = blocks[0].spans[0].bold;
  // Name, issuer and date on lines of their own.
  const starts = blocks.some((block) => block.bullet) ? null : new Set(findStarts(blocks, "certifications"));
  const stacked = starts && starts.size < blocks.length && blocks.filter((block) => findDate(block.text)).length <= starts.size;
  blocks.forEach((block, i) => {
    const date = findDate(block.text);
    const text = date ? date.rest : block.text;
    const continued = i > 0 && !block.bullet && (stacked ? !starts.has(i) : styled && !block.spans[0].bold && !date);
    const previous = out[out.length - 1];
    if (continued) {
      if (date?.end && !previous.date) previous.date = date.end;
      if (!text) return;
      if (!previous.issuer && stacked) previous.issuer = text;
      else previous.note = [previous.note, text.replace(/\t/g, " ")].filter(Boolean).join(", ");
      return;
    }
    const cut = text.match(/\t|\s+[|•·–—]\s+|\s+-\s+|,\s+/);
    const name = cut ? text.slice(0, cut.index) : text;
    const rest = cut ? text.slice(cut.index! + cut[0].length) : "";
    out.push({
      id: uuid(),
      name: name.trim(),
      issuer: rest.replace(/\t|\s+\|\s+/g, ", ").trim(),
      ...(date?.end ?? date?.start ? { date: date.end ?? date.start } : {}),
      ...(block.links[0] ? { link: { url: block.links[0], label: "" } } : {}),
      note: "",
    });
  });
  return out;
}

function readList(blocks: Block[]) {
  return blocks.flatMap(({ text }) => {
    const level = text.match(/^(fluent|native|basic|intermediate|professional|conversational|mother tongue)\s*:\s*(.+)$/i);
    if (level) return skillsOf(level[2]).map((item) => ({ ...item, text: `${item.text} (${level[1].toLowerCase()})` }));
    return skillsOf(text.replace(/^(?:spoken|written|languages?|bahasa)\s*:\s*/i, ""));
  });
}

function readReferences(input: Block[]): Reference[] {
  const out: Reference[] = [];
  // Two people side by side are read one after the other.
  const columns = input[0].text.split("\t").length;
  const blocks =
    columns > 1 && input.filter((block) => block.text.split("\t").length === columns).length > 1
      ? Array.from({ length: columns }, (_, n) =>
          input.flatMap((block, i): Block[] => {
            const text = block.text.split("\t")[n];
            return text ? [{ ...block, text, gap: i === 0 && n > 0 ? 2 : block.gap }] : [];
          }),
        ).flat()
      : input;
  for (const block of blocks) {
    let last = out[out.length - 1];
    if (!last || (last.email || last.phone || block.gap > 0.8) && !EMAIL_RE.test(block.text) && !PHONE_RE.test(block.text)) {
      out.push((last = { id: uuid(), name: "", role: "", company: "", email: "", phone: "" }));
    }
    const email = block.text.match(EMAIL_RE)?.[0];
    const phone = block.text.replace(email ?? "", "").match(PHONE_RE)?.[0];
    if (email) last.email ||= email;
    if (phone) last.phone ||= phone.trim();
    const text = block.text.replace(email ?? "", "").replace(phone ?? "", "").replace(/\b(?:e-?mail|phone|tel|mobile)\b\s*:?/gi, "");
    for (const part of text.split(/\t|[,|•·]/).map((piece) => piece.trim()).filter((piece) => /\p{L}/u.test(piece))) {
      if (!last.name) last.name = part;
      else if (!last.role) last.role = part;
      else last.company = [last.company, part].filter(Boolean).join(", ");
    }
  }
  return out;
}

/** Read a section's lines as its role says. Everything on a line ends up somewhere. */
export function readSection(found: FoundSection): Section | null {
  if (found.role === "skip" || found.role === "contact" || !found.blocks.length) return null;
  const { id, role, title, blocks } = found;
  const base = { id, role, title };
  const kind = KIND_OF_ROLE[role];
  switch (kind) {
    case "text":
      return { ...base, kind, items: blocks.map(({ text }) => ({ id: uuid(), text: fromPlain(text.replace(/\t/g, " ")) })) };
    case "entries":
      return { ...base, kind, items: readEntries(blocks, role, found).map(({ entry }) => entry) };
    case "skills":
      return { ...base, kind, items: readSkills(blocks) };
    case "credentials":
      return { ...base, kind, items: readCredentials(blocks) };
    case "list":
      return { ...base, kind, items: readList(blocks) };
    case "references":
      return { ...base, kind, items: readReferences(blocks) };
  }
}

