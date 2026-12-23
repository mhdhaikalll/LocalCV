import type { PdfItem, PdfPage } from "./pdf-layout";

type PdfJs = typeof import("pdfjs-dist");
interface TreeNode {
  role?: string;
  type?: string;
  id?: string;
  children?: TreeNode[];
}

/** Paragraph-like tags: text inside one of these belongs together. */
const BLOCK_TAG = /^(?:P|H\d?|LI|LBody|TD|TH|Div|Caption|BlockQuote|Title)$/;

/** Which paragraph and list each tagged piece of a page belongs to. */
function readTags(tree: TreeNode | null): Map<string, { block: string; list: number }> {
  const tags = new Map<string, { block: string; list: number }>();
  let count = 0;
  const walk = (node: TreeNode, block: string, list: number) => {
    if (node.type === "content" && node.id) {
      if (block) tags.set(node.id, { block, list });
      return;
    }
    const role = node.role ?? "";
    const next = BLOCK_TAG.test(role) ? `${++count}` : block;
    // A label (the bullet) sits beside the text, in the same item.
    for (const child of node.children ?? []) walk(child, role === "LBody" || role === "Lbl" ? block : next, list + Number(role === "LI"));
  };
  if (tree) walk(tree, "", 0);
  return tags;
}

/** What is printed where. Takes the library so tests can pass their own build of it. */
export async function readPdfPages(pdfjs: PdfJs, data: Uint8Array): Promise<PdfPage[]> {
  const task = pdfjs.getDocument({ data, fontExtraProperties: true, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const pages: PdfPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      // Fonts are only loaded with the drawing instructions.
      const [content, tree, annotations] = await Promise.all([
        page.getTextContent({ includeMarkedContent: true }),
        page.getStructTree().catch(() => null) as Promise<TreeNode | null>,
        page.getAnnotations().catch(() => []) as Promise<{ url?: string; rect: number[] }[]>,
        page.getOperatorList(),
      ]);
      const tags = readTags(tree);
      const looks = new Map<string, { bold: boolean; italic: boolean }>();
      const look = (font: string) => {
        let known = looks.get(font);
        if (!known) {
          const name: string = page.commonObjs.has(font) ? (page.commonObjs.get(font)?.name ?? "") : "";
          known = { bold: /bold|black|heavy|demi|-?semibd|cmbx/i.test(name), italic: /italic|oblique|cmti/i.test(name) };
          looks.set(font, known);
        }
        return known;
      };

      const items: PdfItem[] = [];
      const open: (string | undefined)[] = [];
      for (const item of content.items) {
        if (!("str" in item)) {
          if (item.type.startsWith("begin")) open.push(item.id);
          else open.pop();
          continue;
        }
        const [a, b, c, d, x, y] = item.transform as number[];
        // Skip blanks (gaps are measured) and text turned on its side.
        if (!item.str.trim() || Math.abs(b) > Math.abs(a)) continue;
        const id = open.findLast(Boolean);
        items.push({
          text: item.str,
          x,
          y,
          width: item.width,
          size: Math.hypot(c, d),
          ...look(item.fontName),
          ...(id ? tags.get(id) : undefined),
        });
      }
      pages.push({
        items,
        links: annotations.flatMap(({ url, rect }) => (url ? [{ url, x: rect[0], y: rect[1], right: rect[2], top: rect[3] }] : [])),
      });
    }
    return pages;
  } finally {
    void task.destroy();
  }
}

export async function loadPdfJs(): Promise<PdfJs> {
  const pdfjs = await import("pdfjs-dist");
  // The worker is copied to public/ by scripts/copy-pdf-worker.mjs (runs on
  // dev/build) so it is served as a same-origin static asset, in sync with the
  // installed pdfjs-dist version.
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}
