import { openingVerb } from "@/lib/suggestions/verbs";
import { bulletOf, closeLetterSpacing, makeBlock, type Block, type Span } from "./blocks";
import { headingRole } from "./headings";
import { EMAIL_RE, findDate, PHONE_RE } from "./words";

export interface PdfItem extends Span {
  x: number;
  y: number;
  width: number;
  size: number;
  /** From the file's own structure, when it has one. */
  block?: string;
  list?: number;
}

export interface PdfPage {
  items: PdfItem[];
  links: { url: string; x: number; y: number; right: number; top: number }[];
}

/** Text on one line without a wide gap in it. */
interface Segment {
  spans: Span[];
  text: string;
  x: number;
  right: number;
  y: number;
  size: number;
  /** Where the text starts after a list marker. */
  textX: number;
  block?: string;
  list?: number;
  links: string[];
}

interface Row {
  y: number;
  segments: Segment[];
}

interface Line {
  segments: Segment[];
  y: number;
  page: number;
}

const WIDE_GAP = 1.5;
const WORD_GAP = 0.12;

function toRows(page: PdfPage): Row[] {
  const rows: { y: number; size: number; items: PdfItem[] }[] = [];
  for (const item of [...page.items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    if (row && row.y - item.y < 0.4 * Math.max(row.size, item.size)) {
      row.items.push(item);
      row.size = Math.max(row.size, item.size);
    } else rows.push({ y: item.y, size: item.size, items: [item] });
  }
  return rows.map(({ y, items }) => {
    const segments: Segment[] = [];
    for (const item of items.sort((a, b) => a.x - b.x)) {
      const last = segments[segments.length - 1];
      const size = Math.max(item.size, last?.size ?? 0);
      const gap = last ? item.x - last.right : 0;
      const marker = last && bulletOf(`${last.text} `).trim() === last.text.trim();
      // A date in a narrow margin can come close to the text beside it.
      const wide = gap > 0.6 * size && isDate(last!) ? 0.6 : WIDE_GAP;
      if (last && (gap < wide * size || (marker && gap < 4 * size))) {
        const spaced = gap > WORD_GAP * size && !/\s$/.test(last.text) && !/^\s/.test(item.text);
        // Kept wider for now, to tell words from letters in "W O R K  H I S T O R Y".
        const glue = spaced ? (gap > 0.6 * size ? "  " : " ") : "";
        if (marker) last.textX = item.x;
        last.spans.push({ text: glue + item.text, bold: item.bold, italic: item.italic });
        last.text += glue + item.text;
        last.right = Math.max(last.right, item.x + item.width);
        last.size = marker ? item.size : size;
      } else {
        segments.push({
          spans: [{ text: item.text, bold: item.bold, italic: item.italic }],
          text: item.text,
          x: item.x,
          // "• Built" can be one piece of text.
          textX: item.x + (item.width * bulletOf(item.text).length) / item.text.length,
          right: item.x + item.width,
          y,
          size: item.size,
          links: [],
          ...(item.block ? { block: item.block, list: item.list } : {}),
        });
      }
    }
    for (const segment of segments) {
      const closed = closeLetterSpacing(segment.text);
      if (closed !== segment.text) [segment.text, segment.spans] = [closed, [{ ...segment.spans[0], text: closed }]];
    }
    for (const link of page.links) {
      const middle = y + items[0].size / 3;
      if (middle < link.y || middle > link.top) continue;
      segments.find((s) => s.x < link.right - 1 && s.right > link.x + 1)?.links.push(link.url);
    }
    return { y, segments };
  });
}

const PAGE_NUMBER = /^(?:page|muka surat|m\/s)?\s*\d{1,2}\s*(?:(?:of|\/|daripada)\s*\d{1,2})?$/i;

/**
 * Take out page numbers, and short lines repeated at the same height on another
 * page. Anything longer or elsewhere is kept: losing a point is worse than
 * keeping a header.
 */
function dropRunning(pages: Row[][]): Row[][] {
  if (pages.length < 2) return pages;
  const plain = (row: Row) => {
    const text = row.segments.map((s) => s.text.trim()).join(" ");
    return text.length > 70 || bulletOf(text) ? "" : `${Math.round(row.y / 4)} ${text.replace(/\b(page|of|\/)\s*\d+/gi, "$1 #")}`;
  };
  const edges = (rows: Row[]) => [...rows.slice(0, 2), ...rows.slice(-2)];
  const seen = new Map<string, number>();
  for (const rows of pages) for (const text of new Set(edges(rows).map(plain))) seen.set(text, (seen.get(text) ?? 0) + 1);
  return pages.map((rows, page) => {
    const edge = new Set(edges(rows));
    return rows.flatMap((row) => {
      if (!edge.has(row)) return [row];
      const segments = row.segments.filter((s) => !PAGE_NUMBER.test(s.text.trim()));
      if (!segments.length || (page > 0 && plain(row) && seen.get(plain(row))! > 1)) return [];
      return [{ ...row, segments }];
    });
  });
}

// ---- Columns ----

const MIN_GUTTER = 7;

interface Columns {
  /** Rows of the page that are split, and the x to split them at. */
  from: number;
  to: number;
  at: number;
}

/** Empty bands running down the given rows, as [left edge, right edge]. */
function gutters(rows: Row[]): [number, number][] {
  const spans = rows.flatMap((row) => row.segments.map((s) => [s.x, s.right] as const)).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let edge = spans[0]?.[1] ?? 0;
  for (const [x, right] of spans) {
    if (x - edge >= MIN_GUTTER) out.push([edge, x]);
    edge = Math.max(edge, right);
  }
  return out;
}

const isHeading = (s: Segment) => headingRole(closeLetterSpacing(s.text)) !== undefined && !bulletOf(s.text);
const isDate = (s: { text: string }) => {
  const date = findDate(s.text);
  return date !== null && !/\p{L}{3}/u.test(date.rest);
};

/**
 * Dates at the right edge and headings in the margin also leave an empty band, so
 * a band only counts as a gap between columns when both sides read on their own.
 */
function isColumnGap(rows: Row[], at: number): boolean {
  const left = rows.flatMap((row) => row.segments.filter((s) => s.x < at));
  const right = rows.flatMap((row) => row.segments.filter((s) => s.x >= at));
  const text = (side: Segment[]) => side.filter((s) => !isHeading(s) && !isDate(s));
  const headings = (side: Segment[]) => side.filter(isHeading).length;
  const [l, r] = [headings(left), headings(right)];
  if (l && r) return text(left).length > 0 && text(right).length > 0;
  // One side has headings of its own; the other must be more than their margin.
  const [without, withHeadings] = l ? [right, left] : [left, right];
  if (!l && !r) return false;
  const shared = rows.filter((row) => row.segments.some((s) => s.x < at) && row.segments.some((s) => s.x >= at)).length;
  // What stands beside it without a heading is contact details, not places and dates.
  const contact = without.some((s) => EMAIL_RE.test(s.text) || PHONE_RE.test(s.text)) && !without.some(isDate);
  return contact && text(withHeadings).length > (l || r) && text(without).length >= 3 && shared < 0.6 * without.length;
}

function findColumns(rows: Row[]): Columns | null {
  const headings = rows.flatMap((row, i) => (row.segments.some(isHeading) ? [i] : []));
  if (rows.reduce((sum, row) => sum + row.segments.filter(isHeading).length, 0) < 2) return null;
  const last = headings[headings.length - 1];
  for (let from = 0; from <= last; from++) {
    // A full-width header is above the columns, a full-width footer below.
    for (let to = rows.length; to > last; to--) {
      const part = rows.slice(from, to);
      const gap = gutters(part)
        .filter(([, x]) => isColumnGap(part, x))
        .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
      if (gap) return { from, to, at: gap[1] - 1 };
      if (rows.length - to > 3) break;
    }
  }
  return null;
}

/** The lines of the file in reading order, one list for each column. */
function toStreams(pages: Row[][]): Line[][] {
  const top: Line[] = [];
  const left: Line[] = [];
  const right: Line[] = [];
  let at: number | undefined;
  const width = (lines: Line[]) => Math.max(0, ...lines.map((l) => l.segments[l.segments.length - 1].right)) - Math.min(...lines.map((l) => l.segments[0].x));

  pages.forEach((rows, page) => {
    const line = (row: Row, segments = row.segments): Line => ({ segments, y: row.y, page });
    let columns = findColumns(rows);
    // Later pages may have no headings, or an empty side column.
    if (!columns && at !== undefined && rows.length) {
      const crossed = rows.some((row) => row.segments.some((s) => s.x < at! - 2 && s.right > at! + 2));
      if (!crossed) columns = { from: 0, to: rows.length, at };
    }
    const main = left.length && right.length ? (width(left) > width(right) ? left : right) : top;
    if (!columns) {
      main.push(...rows.map((row) => line(row)));
      return;
    }
    at = columns.at;
    rows.forEach((row, i) => {
      if (i < columns.from) (page === 0 ? top : main).push(line(row));
      else if (i >= columns.to) (width(left) > width(right) ? left : right).push(line(row));
      else {
        const sides = [row.segments.filter((s) => s.x < columns.at), row.segments.filter((s) => s.x >= columns.at)];
        if (sides[0].length) left.push(line(row, sides[0]));
        if (sides[1].length) right.push(line(row, sides[1]));
      }
    });
  });
  return [top, left, right].filter((stream) => stream.length);
}

// ---- Lines to paragraphs ----

/** Separate what only shares a line by accident: margin headings, wrapped margin dates. */
function splitMargins(lines: Line[]): Line[] {
  const out: Line[] = [];
  lines.forEach((line, i) => {
    const [first, ...rest] = line.segments;
    if (rest.length && isHeading(first)) {
      out.push({ ...line, segments: [first] }, { ...line, segments: rest });
      return;
    }
    const next = lines[i + 1];
    // "Mar 2021 –" above "Present"
    if (/[-–—]\s*$/.test(first.text) && next && Math.abs(next.segments[0].x - first.x) < 2 && next.segments[0].text.trim().length < 16) {
      const joined = `${first.text.trim()} ${next.segments[0].text.trim()}`;
      if (findDate(joined)?.range) {
        first.spans = [{ ...first.spans[0], text: joined }];
        first.text = joined;
        next.segments = next.segments.slice(1);
      }
    }
    if (line.segments.length) out.push(line);
  });
  return out;
}

const firstWordWidth = (s: Segment) => ((s.right - s.textX) * (s.text.trim().split(/\s/)[0].length + 1)) / Math.max(1, s.text.length);

const startsWithDate = (text: string) => {
  const date = findDate(text);
  return date !== null && (date.range || date.rest === "") && text.trim().endsWith(date.rest) && /^\S{0,12}\s?.{0,3}(?:19|20)\d{2}/.test(text.trim());
};

/** "Built …", "Mengurus …": the start of a new point rather than a wrapped line. */
const opensPoint = (text: string) => openingVerb(text) !== undefined || /^(?:Me[mnl]?|Ber)\p{Ll}{4,} /u.test(text);

/** Whether a line carries on the paragraph above it rather than starting one. */
function continues(above: Line, line: Line, start: Segment, margin: number, edge: number, joined: boolean): boolean {
  if (above.segments.length > 1 || line.segments.length > 1) return false;
  const [a, b] = [above.segments[0], line.segments[0]];
  if (above.page === line.page && a.block && b.block) return a.block === b.block;
  if (bulletOf(b.text) || startsWithDate(b.text) || isHeading(b) || isHeading(a) || Math.abs(a.size - b.size) > 0.6) return false;
  if (above.page === line.page && above.y - line.y > 1.8 * b.size) return false;
  const centred = Math.abs(a.x + a.right - b.x - b.right) < 4 && Math.abs(a.x - b.x) > 4;
  if (Math.abs(b.x - start.textX) > 3 && Math.abs(b.x - a.x) > 3 && !centred) return false;
  const [end, next] = [a.spans[a.spans.length - 1], b.spans[0]];
  if (end.bold !== next.bold && (b.spans.length === 1 || a.spans.length === 1)) return false;

  const text = b.text.trim();
  const lower = /^[\p{Ll}(&]/u.test(text);
  const full = a.right + firstWordWidth(b) > margin - 0.3 * b.size;
  if (!full) return lower && !/[.:;]$/.test(a.text.trim()) && a.right - a.x > 0.75 * (margin - a.x);
  if (lower) return true;
  // In a narrow column every short item fills its line.
  const ended = a.text.trim();
  const open = /[,/&-]$|\b(?:of|and|the|for|in|at|to|with|dan|di|untuk)$/i.test(ended) || ended.includes(",") || (ended.includes("(") && !ended.includes(")"));
  if (ended.length < 26 && !open && !joined && !(end.bold && next.bold)) return false;
  // Two points can both fill theirs, when the file does not have bullets as text.
  return !(start.x - edge > 5 && !bulletOf(start.text) && opensPoint(text));
}

function toBlocks(input: Line[]): Block[] {
  const lines = splitMargins(input);
  const margin = Math.max(...lines.map((line) => line.segments[line.segments.length - 1].right));
  const edge = Math.min(...lines.map((line) => line.segments[0].x));
  const groups: Line[][] = [];
  for (const line of lines) {
    const group = groups[groups.length - 1];
    if (group && continues(group[group.length - 1], line, group[0].segments[0], margin, edge, group.length > 1)) group.push(line);
    else groups.push([line]);
  }

  // Lists whose bullets are drawn or left out show only as an indent.
  const start = (line: Line) => {
    const [first, second] = line.segments;
    return second && isDate(first) ? second.x : first.x;
  };
  return groups.flatMap((group, i): Block[] => {
    const [first] = group;
    const spans: Span[] = [];
    const add = (more: Span[], glue: string) => {
      if (spans.length && glue) spans[spans.length - 1].text = spans[spans.length - 1].text.trimEnd() + glue;
      spans.push(...more.map((span) => ({ ...span })));
    };
    for (const line of group) {
      const before = spans[spans.length - 1]?.text.trimEnd() ?? "";
      const glue = !spans.length || /\p{L}-$/u.test(before) || /\/$/.test(before) ? "" : " ";
      line.segments.forEach((s, n) => add(s.spans, n ? "\t" : glue));
    }
    const previous = groups[i - 1]?.at(-1);
    const size = Math.max(...first.segments.map((s) => s.size));
    const gap = previous && previous.page === first.page ? Math.max(0, (previous.y - first.y) / (1.2 * size) - 1) : 0;
    const list = first.segments[0].list ?? 0;
    const block = makeBlock(spans, {
      size,
      gap,
      x: start(first),
      bullet: list > 1 ? 2 : list ? 1 : 0,
      links: group.flatMap((line) => line.segments.flatMap((s) => s.links)),
    });
    return block ? [block] : [];
  });
}

/** Paragraphs of a PDF, one list for each column, the page header first. */
export function layoutPdf(pages: PdfPage[]): Block[][] {
  return toStreams(dropRunning(pages.map(toRows))).map(toBlocks);
}
