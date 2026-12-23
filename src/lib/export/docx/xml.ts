/** Small pieces of WordprocessingML. The order of properties is fixed by the format. */

/** Characters XML cannot hold at all, which pasted text sometimes brings along. */
// With the "u" flag, only halves of a character without the other half match.
const FORBIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff\ud800-\udfff]/gu;

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

export function escapeXml(text: string): string {
  return text.replace(FORBIDDEN, "").replace(/[&<>"]/g, (char) => ENTITIES[char]);
}

/** Points to twentieths of a point, the format's unit of length. */
export const twips = (pt: number) => Math.round(pt * 20);

/** Word wants six digits. Anything else falls back to black. */
export function hex(color: string): string {
  const short = color.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short) return short.slice(1).map((digit) => digit + digit).join("").toUpperCase();
  return /^#[0-9a-f]{6}/i.test(color) ? color.slice(1, 7).toUpperCase() : "000000";
}

export interface RunProps {
  font?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  caps?: boolean;
  color?: string;
  /** Space between letters, in points. */
  tracking?: number;
  /** In points. */
  size?: number;
  lang?: string;
}

const flag = (name: string, value: boolean | undefined) =>
  value === undefined ? "" : value ? `<w:${name}/>` : `<w:${name} w:val="0"/>`;

export function runProps(props: RunProps): string {
  const half = props.size === undefined ? 0 : Math.round(props.size * 2);
  const inner = [
    props.font
      ? `<w:rFonts w:ascii="${props.font}" w:hAnsi="${props.font}" w:cs="${props.font}"/>`
      : "",
    flag("b", props.bold),
    flag("i", props.italic),
    flag("caps", props.caps),
    props.color ? `<w:color w:val="${hex(props.color)}"/>` : "",
    props.tracking ? `<w:spacing w:val="${twips(props.tracking)}"/>` : "",
    half ? `<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>` : "",
    props.underline ? '<w:u w:val="single"/>' : "",
    props.lang ? `<w:lang w:val="${props.lang}"/>` : "",
  ].join("");
  return inner && `<w:rPr>${inner}</w:rPr>`;
}

/** Text as one run, with its line breaks and tabs. */
export function run(text: string, props: RunProps = {}): string {
  if (!text) return "";
  const body = text
    .split(/(\r?\n|\t)/)
    .map((part) =>
      part === "\t"
        ? "<w:tab/>"
        : /^\r?\n$/.test(part)
          ? "<w:br/>"
          : part && `<w:t xml:space="preserve">${escapeXml(part)}</w:t>`,
    )
    .join("");
  return `<w:r>${runProps(props)}${body}</w:r>`;
}

export interface ParagraphProps {
  style?: string;
  keepNext?: boolean;
  keepLines?: boolean;
  pageBreakBefore?: boolean;
  list?: { id: number; level: number };
  rule?: { pt: number; color: string };
  /** A right-hand tab stop, in points from the left. */
  tab?: number;
  /** In points. */
  before?: number;
  after?: number;
  /** As a multiple of the font's own line. */
  line?: number;
  indent?: number;
  hanging?: number;
  align?: "left" | "center" | "right" | "justify";
  outline?: number;
}

export function paragraphProps(props: ParagraphProps): string {
  const spacing = [
    props.before === undefined ? "" : ` w:before="${twips(props.before)}"`,
    props.after === undefined ? "" : ` w:after="${twips(props.after)}"`,
    props.line === undefined ? "" : ` w:line="${Math.round(props.line * 240)}" w:lineRule="auto"`,
  ].join("");
  const inner = [
    props.style ? `<w:pStyle w:val="${props.style}"/>` : "",
    props.keepNext ? "<w:keepNext/>" : "",
    props.keepLines ? "<w:keepLines/>" : "",
    props.pageBreakBefore ? "<w:pageBreakBefore/>" : "",
    props.list
      ? `<w:numPr><w:ilvl w:val="${props.list.level}"/><w:numId w:val="${props.list.id}"/></w:numPr>`
      : "",
    props.rule
      ? `<w:pBdr><w:bottom w:val="single" w:sz="${Math.round(props.rule.pt * 8)}" w:space="2" w:color="${hex(props.rule.color)}"/></w:pBdr>`
      : "",
    props.tab === undefined
      ? ""
      : `<w:tabs><w:tab w:val="right" w:pos="${twips(props.tab)}"/></w:tabs>`,
    spacing && `<w:spacing${spacing}/>`,
    props.indent === undefined && props.hanging === undefined
      ? ""
      : `<w:ind w:left="${twips(props.indent ?? 0)}"${props.hanging ? ` w:hanging="${twips(props.hanging)}"` : ""}/>`,
    props.align ? `<w:jc w:val="${props.align === "justify" ? "both" : props.align}"/>` : "",
    props.outline === undefined ? "" : `<w:outlineLvl w:val="${props.outline}"/>`,
  ].join("");
  return inner && `<w:pPr>${inner}</w:pPr>`;
}

export function paragraph(props: ParagraphProps, content: string): string {
  return `<w:p>${paragraphProps(props)}${content}</w:p>`;
}

/** Word insists on a paragraph after a table. This one takes no visible room. */
export const AFTER_TABLE =
  '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>';

export interface Cell {
  /** In points, with its padding. */
  width: number;
  content: string;
  padLeft?: number;
  padRight?: number;
  /** A line down its left side. */
  divider?: { pt: number; color: string };
  middle?: boolean;
}

/**
 * Word reads "keep with next" on the first line of a cell as being about the
 * whole row. A row longer than a page then leaves the page it should start on
 * empty. Said as "no" rather than left out, since heading styles have it too.
 */
export function mayBreak(cell: string): string {
  return cell.replace(
    /^<w:p><w:pPr>(<w:pStyle [^>]*\/>)?(?:<w:keepNext\/>)?/,
    (_, style = "") => `<w:p><w:pPr>${style}<w:keepNext w:val="0"/>`,
  );
}

/** One row without borders, for things that stand side by side. */
export function table(cells: readonly Cell[]): string {
  const total = cells.reduce((sum, cell) => sum + cell.width, 0);
  const zero = ["top", "left", "bottom", "right"]
    .map((side) => `<w:${side} w:w="0" w:type="dxa"/>`)
    .join("");
  const body = cells.map((cell) => {
    const divider = cell.divider
      ? `<w:tcBorders><w:left w:val="single" w:sz="${Math.round(cell.divider.pt * 8)}" w:space="0" w:color="${hex(cell.divider.color)}"/></w:tcBorders>`
      : "";
    const padding = `<w:tcMar><w:left w:w="${twips(cell.padLeft ?? 0)}" w:type="dxa"/><w:right w:w="${twips(cell.padRight ?? 0)}" w:type="dxa"/></w:tcMar>`;
    const content = cell.content || "<w:p/>";
    return `<w:tc><w:tcPr><w:tcW w:w="${twips(cell.width)}" w:type="dxa"/>${divider}${padding}${cell.middle ? '<w:vAlign w:val="center"/>' : ""}</w:tcPr>${content}${content.endsWith("</w:tbl>") ? AFTER_TABLE : ""}</w:tc>`;
  });
  return `<w:tbl><w:tblPr><w:tblW w:w="${twips(total)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar>${zero}</w:tblCellMar></w:tblPr><w:tblGrid>${cells.map((cell) => `<w:gridCol w:w="${twips(cell.width)}"/>`).join("")}</w:tblGrid><w:tr>${body.join("")}</w:tr></w:tbl>`;
}
