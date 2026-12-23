import { makeBlock, type Block, type Span } from "./blocks";

/** The parts used of what mammoth reads from a Word file. */
interface Node {
  type: string;
  children?: Node[];
  value?: string;
  href?: string;
  styleName?: string | null;
  numbering?: { level: string | number } | null;
  isBold?: boolean;
  isItalic?: boolean;
  isAllCaps?: boolean;
  fontSize?: number | null;
  breakType?: string;
}

const PLAIN_STYLES = /^(?:normal|list paragraph|no spacing|body text|default)/i;

/** One paragraph can hold several lines, separated by Shift+Enter. */
function fromParagraph(paragraph: Node, blankAbove: number): Block[] {
  const lines: { spans: Span[]; sizes: number[]; links: string[] }[] = [{ spans: [], sizes: [], links: [] }];
  const add = (text: string, run: Node) => {
    const line = lines[lines.length - 1];
    line.spans.push({ text: run.isAllCaps ? text.toUpperCase() : text, bold: Boolean(run.isBold), italic: Boolean(run.isItalic) });
    if (run.fontSize && text.trim()) line.sizes.push(run.fontSize);
  };
  const walk = (node: Node, run: Node) => {
    if (node.type === "text") add(node.value ?? "", run);
    else if (node.type === "tab") add("\t", run);
    else if (node.type === "break") lines.push({ spans: [], sizes: [], links: [] });
    else {
      if (node.type === "hyperlink" && node.href) lines[lines.length - 1].links.push(node.href);
      for (const child of node.children ?? []) walk(child, node.type === "run" ? node : run);
    }
  };
  walk(paragraph, {} as Node);

  const style = paragraph.styleName ?? "";
  const level = paragraph.numbering ? (Number(paragraph.numbering.level) > 0 ? 2 : 1) : 0;
  return lines.flatMap(({ spans, sizes, links }, i) => {
    const block = makeBlock(spans, {
      size: Math.max(0, ...sizes),
      gap: i === 0 ? blankAbove : 0,
      // Numbered headings are still headings.
      bullet: /^(?:heading|title)/i.test(style) ? 0 : level,
      links,
      ...(style && !PLAIN_STYLES.test(style) ? { style } : {}),
    });
    return block ? [block] : [];
  });
}

function fromNodes(nodes: Node[]): Block[] {
  const out: Block[] = [];
  let blank = 0;
  for (const node of nodes) {
    if (node.type === "table") {
      for (const row of node.children ?? []) out.push(...fromRow(row));
    } else if (node.type === "paragraph") {
      const blocks = fromParagraph(node, blank);
      if (blocks.length) blank = 0;
      else blank++;
      out.push(...blocks);
    } else if (node.children) {
      out.push(...fromNodes(node.children));
    }
  }
  return out;
}

/** Tables are used for layout. A row of single lines is one line with gaps in it. */
function fromRow(row: Node): Block[] {
  const cells = (row.children ?? []).map((cell) => fromNodes(cell.children ?? [])).filter((cell) => cell.length);
  if (cells.length < 2 || cells.some((cell) => cell.length > 1 || cell[0].bullet)) return cells.flat();
  const joined = makeBlock(
    cells.flatMap(([cell], i) => (i ? [{ text: "\t", bold: false, italic: false }, ...cell.spans] : cell.spans)),
    { ...cells[0][0], links: cells.flatMap(([cell]) => cell.links) },
  );
  return joined ? [joined] : [];
}

export async function readDocx(arrayBuffer: ArrayBuffer): Promise<Block[][]> {
  const mammoth = await import("mammoth/mammoth.browser");
  let body: Node = { type: "document" };
  await mammoth.convertToHtml(
    { arrayBuffer },
    {
      transformDocument: (document) => {
        body = document as Node;
        return document;
      },
    },
  );
  const blocks = fromNodes(body.children ?? []);
  // Text without a size of its own has the usual one, which is not reported.
  const sizes = blocks.map(({ size }) => size).filter(Boolean);
  const count = (size: number) => sizes.filter((other) => other === size).length;
  const usual = [...new Set(sizes)].sort((a, b) => count(b) - count(a))[0] ?? 0;
  return [blocks.map((block) => ({ ...block, size: block.size || usual }))];
}
