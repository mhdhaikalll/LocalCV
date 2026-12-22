/**
 * Page planning. Pages are drawn as separate sheets from this plan, on screen
 * and in print, so the page count someone sees is the one they get.
 *
 * Rules:
 *  1. A group (an entry with its points) stays whole when it fits on a page.
 *  2. A taller group splits between its pieces, never inside one.
 *  3. A heading, or an entry's title, never ends a page: `keepWithNext`.
 *  4. Columns are planned on their own; the longest decides the page count.
 */
export interface PlanPiece {
  id: string;
  group: string;
  /** Space above in px, dropped at the top of a page. */
  gap: number;
  height: number;
  keepWithNext?: boolean;
  startOnNewPage?: boolean;
}

export interface PlanSection {
  id: string;
  pieces: PlanPiece[];
}

/** Pieces `from` to `to` (exclusive) of one section. */
export interface PageSlice {
  sectionId: string;
  from: number;
  to: number;
}

export interface ColumnPlan {
  pages: PageSlice[][];
  /** Used height of the last page in px, without the header. */
  lastPageHeight: number;
  /** Pieces taller than a page, which no plan can keep whole. */
  oversized: string[];
}

interface Placed extends PlanPiece {
  sectionId: string;
  index: number;
}

/** Rounding differences between two measurements never move a line. */
const EPSILON = 0.5;

function chunk<T>(items: readonly T[], joins: (previous: T, next: T) => boolean): T[][] {
  const chunks: T[][] = [];
  for (const item of items) {
    const last = chunks[chunks.length - 1];
    if (last && joins(last[last.length - 1], item)) last.push(item);
    else chunks.push([item]);
  }
  return chunks;
}

function heightOf(pieces: readonly PlanPiece[], atTop: boolean): number {
  return pieces.reduce(
    (sum, piece, i) => sum + piece.height + (i === 0 && atTop ? 0 : piece.gap),
    0,
  );
}

export function planColumn(
  sections: readonly PlanSection[],
  /** Usable height of a page, and what the header takes from the first one. */
  page: { height: number; firstPageOffset?: number },
): ColumnPlan {
  const pages: PageSlice[][] = [[]];
  const oversized: string[] = [];
  let used = 0;

  const room = () =>
    page.height - (pages.length === 1 ? (page.firstPageOffset ?? 0) : 0) - used + EPSILON;
  const atTop = () => pages[pages.length - 1].length === 0;
  const breakPage = () => {
    pages.push([]);
    used = 0;
  };
  const place = (pieces: readonly Placed[]) => {
    used += heightOf(pieces, atTop());
    for (const piece of pieces) {
      const slices = pages[pages.length - 1];
      const last = slices[slices.length - 1];
      if (last?.sectionId === piece.sectionId) last.to = piece.index + 1;
      else slices.push({ sectionId: piece.sectionId, from: piece.index, to: piece.index + 1 });
    }
  };

  const all: Placed[] = sections.flatMap((section) =>
    section.pieces.map((piece, index) => ({ ...piece, sectionId: section.id, index })),
  );
  const joined = (a: Placed, b: Placed) => a.sectionId === b.sectionId && !b.startOnNewPage;

  const groups = chunk(all, (a, b) => joined(a, b) && (a.group === b.group || !!a.keepWithNext));
  for (const group of groups) {
    if (group[0].startOnNewPage && !atTop()) breakPage();
    if (heightOf(group, atTop()) <= room()) {
      place(group);
      continue;
    }
    if (!atTop() && heightOf(group, true) <= page.height + EPSILON) {
      breakPage();
      place(group);
      continue;
    }

    // Too tall for any page, so fill this one and carry on between the lines.
    for (const run of chunk(group, (a) => !!a.keepWithNext)) {
      const onNewPage = heightOf(run, true);
      if (heightOf(run, atTop()) > room() && (!atTop() || pages.length === 1)) {
        // The header alone on page one is right only when the next page helps.
        const helps = !atTop() || onNewPage <= page.height + EPSILON;
        if (helps) breakPage();
      }
      if (onNewPage > page.height + EPSILON) {
        for (const piece of run) if (piece.height > page.height + EPSILON) oversized.push(piece.id);
      }
      place(run);
    }
  }

  return { pages, lastPageHeight: used, oversized };
}

export interface ResumePlan {
  main: PageSlice[][];
  side: PageSlice[][];
  pageCount: number;
  /** Share of the last page in use, 0 to 100. */
  lastPageFill: number;
  oversized: string[];
}

export function planResume(
  columns: { main: readonly PlanSection[]; side: readonly PlanSection[] },
  page: { height: number; headerHeight: number },
): ResumePlan {
  const box = { height: page.height, firstPageOffset: page.headerHeight };
  const main = planColumn(columns.main, box);
  const side = planColumn(columns.side, box);
  const pageCount = Math.max(main.pages.length, side.pages.length);
  const used = Math.max(
    ...[main, side].map((column) =>
      column.pages.length === pageCount
        ? column.lastPageHeight + (pageCount === 1 ? page.headerHeight : 0)
        : 0,
    ),
  );
  return {
    main: main.pages,
    side: side.pages,
    pageCount,
    lastPageFill: Math.max(0, Math.min(100, Math.round((used / Math.max(1, page.height)) * 100))),
    oversized: [...main.oversized, ...side.oversized],
  };
}
