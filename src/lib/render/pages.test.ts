import { describe, expect, it } from "vitest";
import { planColumn, planResume, type PlanPiece, type PlanSection } from "./pages";

let next = 0;
const piece = (height: number, options: Partial<PlanPiece> = {}): PlanPiece => {
  const id = `p${next++}`;
  return { id, group: id, gap: 10, height, ...options };
};
/** A heading, then one entry: a title and its points. */
function entrySection(id: string, points: number[], options: Partial<PlanPiece> = {}): PlanSection {
  return {
    id,
    pieces: [
      piece(20, { group: id, keepWithNext: true }),
      piece(30, { group: id, keepWithNext: points.length > 0, ...options }),
      ...points.map((height) => piece(height, { group: id, gap: 0, ...options })),
    ],
  };
}
const shape = (pages: ReturnType<typeof planColumn>["pages"]) =>
  pages.map((slices) => slices.map((slice) => `${slice.sectionId}:${slice.from}-${slice.to}`));

describe("planColumn", () => {
  it("keeps everything on one page while it fits exactly", () => {
    // 20 + 10 + 30 + 40, the first gap dropped.
    const plan = planColumn([entrySection("a", [40])], { height: 100 });
    expect(shape(plan.pages)).toEqual([["a:0-3"]]);
    expect(plan.lastPageHeight).toBe(100);
  });

  it("moves a whole entry with its heading when it does not fit", () => {
    const plan = planColumn([entrySection("a", [40]), entrySection("b", [10])], { height: 120 });
    expect(shape(plan.pages)).toEqual([["a:0-3"], ["b:0-3"]]);
  });

  it("splits an entry taller than a page between points, starting on this page", () => {
    const plan = planColumn([entrySection("a", [20, 40]), entrySection("b", [30, 30, 30, 30])], {
      height: 200,
    });
    // b needs 180, so it fits a page and moves whole.
    expect(shape(plan.pages)).toEqual([["a:0-4"], ["b:0-6"]]);

    const tall = planColumn(
      [entrySection("a", [20]), entrySection("b", [30, 30, 30, 30, 30, 30, 30])],
      { height: 200 },
    );
    expect(shape(tall.pages)).toEqual([["a:0-3", "b:0-3"], ["b:3-9"]]);
  });

  it("never leaves a heading or an entry title at the bottom", () => {
    const section: PlanSection = {
      id: "b",
      pieces: [
        piece(20, { keepWithNext: true }),
        piece(20, { keepWithNext: true }),
        piece(30),
        piece(30),
      ],
    };
    const plan = planColumn([{ id: "a", pieces: [piece(40)] }, section], { height: 100 });
    expect(shape(plan.pages)).toEqual([["a:0-1"], ["b:0-3"], ["b:3-4"]]);
  });

  it("starts a new page where asked, but not when already at the top", () => {
    const forced = { id: "b", pieces: [piece(10, { startOnNewPage: true })] };
    expect(planColumn([{ id: "a", pieces: [piece(10)] }, forced], { height: 100 }).pages).toHaveLength(2);
    expect(planColumn([forced], { height: 100 }).pages).toHaveLength(1);
  });

  it("leaves room for the header on the first page only", () => {
    const sections = [1, 2, 3].map((i) => ({ id: `s${i}`, pieces: [piece(40, { gap: 0 })] }));
    const plan = planColumn(sections, { height: 100, firstPageOffset: 50 });
    expect(shape(plan.pages)).toEqual([["s1:0-1"], ["s2:0-1", "s3:0-1"]]);
  });

  it("splits under the header rather than leaving it alone on page one", () => {
    const section = entrySection("a", [30, 30, 30, 30, 30]);
    const plan = planColumn([section], { height: 160, firstPageOffset: 50 });
    expect(shape(plan.pages)).toEqual([["a:0-3"], ["a:3-7"]]);
  });

  it("reports a line taller than a page and still places everything once", () => {
    const pieces = [piece(20), piece(300), piece(20)];
    const plan = planColumn([{ id: "a", pieces }], { height: 100 });
    expect(plan.oversized).toEqual([pieces[1].id]);
    expect(shape(plan.pages)).toEqual([["a:0-1"], ["a:1-2"], ["a:2-3"]]);
  });

  it("ignores rounding differences", () => {
    const pieces = [piece(50, { gap: 0 }), piece(50.3, { gap: 0 })];
    expect(planColumn([{ id: "a", pieces }], { height: 100 }).pages).toHaveLength(1);
  });

  it("places every piece exactly once, in order, within the page", () => {
    // A small deterministic generator, so a failure can be repeated.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 300; round++) {
      const sections = Array.from({ length: 1 + Math.floor(random() * 6) }, (_, s) =>
        entrySection(
          `s${s}`,
          Array.from({ length: Math.floor(random() * 12) }, () => 14 + random() * 50),
          random() < 0.2 ? { keepWithNext: false } : {},
        ),
      );
      const height = 150 + random() * 300;
      const offset = random() * 80;
      const { pages } = planColumn(sections, { height, firstPageOffset: offset });
      const placed = pages.flat().flatMap((slice) => {
        const section = sections.find((candidate) => candidate.id === slice.sectionId)!;
        return section.pieces.slice(slice.from, slice.to).map((p) => p.id);
      });
      expect(placed).toEqual(sections.flatMap((section) => section.pieces.map((p) => p.id)));
      pages.forEach((slices, index) => {
        const pieces = slices.flatMap((slice) =>
          sections.find((s) => s.id === slice.sectionId)!.pieces.slice(slice.from, slice.to),
        );
        const used = pieces.reduce((sum, p, i) => sum + p.height + (i ? p.gap : 0), 0);
        expect(used).toBeLessThanOrEqual(height - (index === 0 ? offset : 0) + 1);
      });
    }
  });
});

describe("planResume", () => {
  const column = (id: string, heights: number[]) =>
    heights.map((height, i) => ({ id: `${id}${i}`, pieces: [piece(height, { gap: 0 })] }));

  it("plans the columns apart and counts the longest", () => {
    const plan = planResume(
      { main: column("m", [60, 60, 60]), side: column("s", [30]) },
      { height: 100, headerHeight: 20 },
    );
    expect(plan.pageCount).toBe(3);
    expect(plan.side).toHaveLength(1);
    expect(plan.lastPageFill).toBe(60);
  });

  it("counts the header in the fill of a single page", () => {
    const plan = planResume({ main: column("m", [30]), side: [] }, { height: 100, headerHeight: 20 });
    expect(plan).toMatchObject({ pageCount: 1, lastPageFill: 50 });
  });
});
