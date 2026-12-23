import { allFieldSpecs } from "@/lib/disciplines";
import { fromPlain, labelIn, type Entry, type SectionRole } from "@/lib/model";
import { openingVerb } from "@/lib/suggestions/verbs";
import { uuid } from "@/lib/uuid";
import type { Block, Span } from "./blocks";
import { findDate, isPlace, isRole, isSchool, splitPlace, titleScore, URL_RE, type FoundDate } from "./words";

/** Choices made on the review screen. Blocks are named by their index. */
export interface EntryFixes {
  /** Where entries start, in place of what was worked out. */
  starts?: number[];
  /** Starts of entries whose title and organisation are the other way round. */
  swapped?: number[];
}

export interface ReadEntry {
  /** Index of its first block. */
  from: number;
  /** Index after its last block. */
  to: number;
  entry: Entry;
}

type Kind = "point" | "text" | "fact" | "head";

/** "Responsibilities:" says nothing the points below it do not. */
const EMPTY_LABEL =
  /^(?:key |main |job )?(?:responsibilities|duties|achievements|accomplishments|scope|description|tasks|tanggungjawab|skop kerja)(?: (?:and|&) (?:responsibilities|duties|achievements))?\s*:?$/i;

const FACT = /^([\p{L}][\p{L} /&'-]{1,30}?)\s*:\s*(\S.*)$/u;
const GRADE = /^(c?gpa|grade|results?|keputusan|pngk)\s*[:–-]?\s*(\d.*)$/i;

let labels: Map<string, { key: string; label: string }> | undefined;

/** The app's own fields by label, so "CGPA" lands where the editor expects it. */
function fieldFor(label: string): { key: string; label: string } {
  if (!labels) {
    labels = new Map();
    for (const { key, label } of allFieldSpecs()) {
      labels.set(label.toLowerCase(), { key, label });
      // A resume this app printed in Malay reads back as the same facts.
      labels.set(labelIn("ms", label).toLowerCase(), { key, label });
    }
    for (const name of ["gpa", "pngk"]) labels.set(name, { key: "cgpa", label: name.toUpperCase() });
    for (const name of ["technologies", "tech", "stack", "tools", "tools used", "technologies used", "built with", "teknologi"]) {
      labels.set(name, { key: "stack", label: "Tech stack" });
    }
  }
  const name = label.trim().toLowerCase();
  return labels.get(name) ?? { key: name.replace(/[^\p{L}\d]+/gu, "-"), label: label.trim() };
}

const parts = (text: string) => text.split(/\t|\s+[|•·]\s+/).map((part) => part.trim()).filter(Boolean);

/** Facts on a line such as "Industry: Retail · Team size: 6", or null when it is not one. */
function factsIn(block: Block): { key: string; label: string; value: string }[] | null {
  if (findDate(block.text)?.range) return null;
  const list = parts(block.text).map((part) => {
    const grade = part.match(GRADE);
    if (grade) return { ...fieldFor(grade[1].length <= 4 ? grade[1].toUpperCase() : grade[1]), value: grade[2].trim() };
    const fact = part.match(FACT);
    return fact && !/^https?$/i.test(fact[1]) ? { ...fieldFor(fact[1]), value: fact[2].trim() } : { key: "", label: "", value: part };
  });
  return list.length && list.some((fact) => fact.key) ? list : null;
}

function kindOf(block: Block): Kind {
  if (block.bullet) return "point";
  const { text } = block;
  const date = findDate(text);
  if (date?.range && text.length < 160) return "head";
  if (factsIn(block) || EMPTY_LABEL.test(text) || (URL_RE.test(text) && !text.replace(URL_RE, "").trim())) return "fact";
  if (block.bold) return text.length < 160 ? "head" : "text";
  const words = text.split(/\s+/).length;
  if (text.length > 110 || (/[.!?;]$/.test(text) && words > 2 && !/\b(?:bhd|ltd|inc|co|corp|hons)\.$/i.test(text))) return "text";
  if (words >= 5 && !text.includes("\t") && openingVerb(text) && !date) return "text";
  return "head";
}

const look = (block: Block) =>
  `${Math.round(block.size * 2)}|${block.bold || block.spans[0].bold}|${block.spans[0].italic}|${block.style ?? ""}`;

/**
 * Where entries start. The first entry shows the pattern: which of its lines
 * holds the date, and how its first line looks.
 */
export function findStarts(blocks: Block[], role: SectionRole): number[] {
  if (!blocks.length) return [];
  const kinds = blocks.map(kindOf);
  // A list of awards or activities, one to a line.
  if (kinds.every((kind) => kind === "point")) return role === "experience" ? [0] : blocks.map((_, i) => i);

  const dated = blocks.map((block, i) => kinds[i] === "head" && findDate(block.text) !== null);
  const firstLook = look(blocks[0]);
  const plain = blocks.every((block) => look(block) === firstLook);
  const starts = new Set([0]);

  const firstDate = dated.indexOf(true);
  const offset = firstDate >= 0 && firstDate <= 3 && kinds.slice(0, firstDate).every((kind) => kind === "head") ? firstDate : -1;
  let previousDate = firstDate;
  if (firstDate >= 0) {
    for (let i = firstDate + 1; i < blocks.length; i++) {
      if (!dated[i]) continue;
      let start = i;
      while (start - 1 > previousDate && kinds[start - 1] === "head" && i - start < Math.max(offset, 0)) start--;
      // After points, every heading line up to the date belongs to the new entry.
      let run = start;
      while (run - 1 > previousDate && kinds[run - 1] === "head") run--;
      if (run > 0 && (kinds[run - 1] === "point" || kinds[run - 1] === "text")) start = run;
      // An entry with a line more than the first one still opens with the same look.
      for (let s = start - 1; s > previousDate && kinds[s] === "head"; s--) {
        if (look(blocks[s]) === firstLook && look(blocks[start]) !== firstLook) start = s;
      }
      previousDate = i;
      starts.add(start);
    }
  }

  for (let i = 1; i < blocks.length; i++) {
    if (kinds[i] !== "head" || dated[i]) continue;
    const covered = [...starts].some((start) => start <= i && blocks.slice(start, i).every((_, n) => kinds[start + n] === "head" || kinds[start + n] === "fact"));
    const same = look(blocks[i]) === firstLook;
    const afterBody = kinds[i - 1] === "point" || kinds[i - 1] === "text";
    if (afterBody && !covered && (firstDate < 0 || same) && (same || blocks[i].bold)) starts.add(i);
    // Headings that follow each other, told apart by their look or the space above.
    else if (firstDate < 0 && kinds[i - 1] !== "point" && ((same && !plain) || (blocks[i].gap >= 0.8 && blocks[i].gap > blocks[i - 1].gap + 0.4))) starts.add(i);
  }

  // "Acme, 2018 – 2024" straight above the first of several roles held there.
  const ordered = [...starts].sort((a, b) => a - b);
  return ordered.filter((start, n) => {
    const above = ordered[n - 1];
    return !(n > 0 && start === above + 1 && dated[start] && dated[above] && look(blocks[start]) !== look(blocks[above]) && kinds[start + 1] !== "head");
  });
}

/** Pieces of a heading line: cut at gaps, separators and where the look changes. */
function headParts(spans: Span[]): string[] {
  const out: string[] = [];
  let last: Span | undefined;
  for (const span of spans) {
    const pieces = span.text.split(/\t|\s+[|•·–—]\s+|\s+-\s+|\s+@\s+/);
    pieces.forEach((piece, i) => {
      const changed = last && (last.bold !== span.bold || last.italic !== span.italic);
      // "Bachelor of *Science*" is one name; "**Engineer**, Acme" is two.
      const cut = i > 0 || !last || (changed && (/^\s*[,|(–—-]/.test(span.text) || /[,|–—-]\s*$/.test(last.text) || last.bold !== span.bold));
      if (cut) out.push(piece);
      else out[out.length - 1] += piece;
    });
    last = span;
  }
  return out.map((piece) => piece.replace(/^[\s,;:|•·–—-]+|[\s,;:|•·–—-]+$/g, "").replace(/^\(([^()]*)\)$/, "$1").replace(/^(?:at|di)\s+(?=\p{Lu})/u, "").trim()).filter((piece) => /[\p{L}\p{N}]/u.test(piece) && !/^(?:at|di)$/.test(piece));
}

/** The same spans without the date found in them. */
function spansWithout(block: Block, date: FoundDate): Span[] {
  const at = [...block.spans].findIndex((span) => {
    const found = findDate(span.text);
    return found && found.range === date.range;
  });
  if (at < 0) return [{ text: date.rest, bold: block.bold, italic: false }];
  return block.spans.flatMap((span, i) => (i === at ? [{ ...span, text: findDate(span.text)!.rest }] : [span])).filter((span) => span.text);
}

interface Head {
  names: string[];
  location: string;
  date?: FoundDate;
  fields: { key: string; label: string; value: string }[];
  link?: string;
  /** How many names stand on the first line that has any. */
  together: number;
  summary: string[];
}

function readHead(blocks: Block[], education: boolean): Head {
  const head: Head = { names: [], location: "", fields: [], together: 0, summary: [] };
  for (const block of blocks) {
    const kind = kindOf(block);
    const facts = kind === "fact" ? factsIn(block) : null;
    if (facts) {
      for (const fact of facts) {
        if (fact.key) head.fields.push(fact);
        else if (education && !head.fields.some(({ key }) => key === "field")) head.fields.push({ key: "field", label: "Field of study", value: fact.value });
        else head.summary.push(fact.value);
      }
      continue;
    }
    if (EMPTY_LABEL.test(block.text)) continue;
    const url = block.text.match(URL_RE)?.[0];
    if (url && !head.link) head.link = url;
    if (kind === "fact") continue;
    if (kind === "text") {
      head.summary.push(block.text);
      continue;
    }
    const date = findDate(block.text);
    // The role's own dates are nearer to it than the total at that employer.
    if (date) head.date = date;
    let spans = date ? spansWithout(block, date) : block.spans;
    if (url) spans = spans.map((span) => ({ ...span, text: span.text.replace(url, "") }));
    for (let part of headParts(spans)) {
      const grade = part.match(GRADE);
      if (grade) {
        head.fields.push({ ...fieldFor(grade[1].toUpperCase()), value: grade[2].trim() });
        continue;
      }
      if (!head.location) {
        if (isPlace(part, head.names.length > 1) && (head.names.length > 0 || part.includes(","))) {
          head.location = part;
          continue;
        }
        const { rest, place } = splitPlace(part);
        if (place) [head.location, part] = [place, rest];
      }
      head.names.push(part);
    }
    head.together ||= head.names.length;
  }
  if (!head.link) head.link = blocks.flatMap((block) => block.links)[0];
  return head;
}

/** "Engineer, Acme" or "Engineer at Acme" as two names, when the words show it. */
function splitName(name: string, education: boolean): string[] {
  const at = name.match(/^(.+?)\s+(?:at|di)\s+(\p{Lu}.*)$/u);
  if (at && isRole(at[1])) return [at[1], at[2]];
  const commas = [...name.matchAll(/,\s+/g)];
  for (const comma of commas) {
    const pair = [name.slice(0, comma.index), name.slice(comma.index + comma[0].length)];
    const [a, b] = pair.map((part) => titleScore(part, education));
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) return pair;
  }
  if (commas.length === 1) {
    const pair = name.split(/,\s+/);
    const [a, b] = pair.map((part) => titleScore(part, education));
    if (a !== b && !/^(?:inc|ltd|llc|co|corp)\b/i.test(pair[1])) return pair;
  }
  return [name];
}

const PAIRED = new Set<SectionRole>(["experience", "engagements", "education", "activities"]);

export function readEntries(blocks: Block[], role: SectionRole, fixes: EntryFixes = {}): ReadEntry[] {
  if (!blocks.length) return [];
  const education = role === "education";
  const starts = fixes.starts?.length ? [...fixes.starts].sort((a, b) => a - b) : findStarts(blocks, role);
  if (starts[0] !== 0) starts.unshift(0);

  const raw = starts.map((from, n) => {
    const to = starts[n + 1] ?? blocks.length;
    const own = blocks.slice(from, to);
    const kinds = own.map(kindOf);
    const listed = kinds.every((kind) => kind === "point");
    // Headings run until the first point. What looks like one after that is a point.
    let body = listed ? 1 : kinds.indexOf("point");
    if (body < 0) body = kinds.indexOf("text") < 0 ? own.length : kinds.indexOf("text");
    const top = own.slice(0, Math.max(body, 1)).map((block, i): Block => (listed && i === 0 ? { ...block, bullet: 0 } : block));
    const head = readHead(top, education);
    if (listed && !head.names.length) head.names = head.summary.splice(0, 1);
    if (PAIRED.has(role) && head.names.length === 1) head.names = splitName(head.names[0], education);

    const rest = own.slice(Math.max(body, 1)).filter((block) => !EMPTY_LABEL.test(block.text));
    if (!rest.some((block) => block.bullet) && rest.length === 1) head.summary.push(rest.pop()!.text);
    return { from, to, head, rest, first: own[0] };
  });

  // Which comes first is the same through a list, so clear entries settle unclear ones.
  const order = raw.reduce((sum, { head: { names } }) => (names.length > 1 ? sum + titleScore(names[0], education) - titleScore(names[1], education) : sum), 0);

  let employer = "";
  return raw.map(({ from, to, head, rest, first }): ReadEntry => {
    let [title = "", organisation = "", ...more] = head.names;
    if (PAIRED.has(role)) {
      if (organisation) {
        const own = titleScore(title, education) - titleScore(organisation, education);
        if ((own || order) < 0) [title, organisation] = [organisation, title];
        // "Acme Sdn Bhd / Finance Department / Accountant"
        const better = more.findIndex((name) => titleScore(name, education) > 0);
        if (titleScore(title, education) <= 0 && better >= 0) [title, more[better]] = [more[better], title];
        // "University of Washington, Foster School of Business"
        if (education) {
          const schools = head.names.filter((name) => name === organisation || (more.includes(name) && isSchool(name)));
          if (schools.length > 1) [organisation, more] = [schools.join(", "), more.filter((name) => !schools.includes(name))];
        }
      } else if (titleScore(title, education) < 0) {
        [title, organisation] = ["", title];
      } else if (role === "experience" && employer && look(first) !== look(raw[0].first)) {
        organisation = employer;
      }
    } else if (organisation && head.together < 2 && titleScore(organisation, education) >= 0) {
      // The line below a project's name says what it is, not who it was for.
      more = [organisation, ...more];
      organisation = "";
    } else if (organisation) {
      // "Bus Tracker | Flutter, Firebase"
      if (role === "projects" && organisation.includes(",") && !head.fields.some(({ key }) => key === "stack")) {
        head.fields.push({ ...fieldFor("Tech stack"), value: organisation });
        organisation = "";
      }
    }
    if (fixes.swapped?.includes(from)) [title, organisation] = [organisation, title];
    if (organisation) employer = organisation;

    const listStart = Math.min(...rest.filter((block) => block.bullet).map((block) => block.x));
    const keys = new Set<string>();
    const entry: Entry = {
      id: uuid(),
      title: fromPlain(title),
      organisation,
      location: head.location,
      ...(head.date?.start ? { start: head.date.start } : {}),
      ...(head.date?.end ? { end: head.date.end } : {}),
      current: head.date?.current ?? false,
      ...(head.link ? { link: { url: head.link, label: "" } } : {}),
      summary: fromPlain([...more, ...head.summary].join(more.length ? " · " : " ")),
      fields: head.fields.filter(({ key }) => !keys.has(key) && keys.add(key)),
      points: rest.map((block) => ({
        id: uuid(),
        text: fromPlain(block.text.replace(/\t/g, " ")),
        level: block.bullet === 2 || (block.bullet === 1 && block.x > listStart + 6) ? 1 : 0,
        tags: [],
      })),
    };
    return { from, to, entry };
  });
}
