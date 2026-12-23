import { isSafeHref, type BulletStyle, type RichText } from "@/lib/model";
import type { PageMetrics } from "@/lib/render";
import { escapeXml, paragraphProps, run, runProps, twips, type ParagraphProps, type RunProps } from "./xml";

/**
 * Inter is a web font few people have, and Word would put something else in its
 * place without saying so. Arial is close, and slightly narrower, so lines do
 * not grow.
 */
const WORD_FONTS: Record<string, { name: string; line: number }> = {
  Inter: { name: "Arial", line: 1.15 },
  Arial: { name: "Arial", line: 1.15 },
  Helvetica: { name: "Arial", line: 1.15 },
  Georgia: { name: "Georgia", line: 1.136 },
  Times: { name: "Times New Roman", line: 1.15 },
  Calibri: { name: "Calibri", line: 1.22 },
};

export function wordFont(name: string): { name: string; line: number } {
  return WORD_FONTS[name] ?? WORD_FONTS.Inter;
}

export interface Picture {
  /** A PNG, already cut to its shape. */
  data: Uint8Array;
  sizePt: number;
}

export interface DocxPart {
  path: string;
  content: string | Uint8Array;
}

export const META_COLOR = "#4b5563";
export const INK = "#111827";

const BULLETS = { disc: "•", dash: "–", square: "▪", number: "" } as const;
type ListStyle = keyof typeof BULLETS;
const LIST_STYLES = Object.keys(BULLETS) as ListStyle[];

export const LIST_INDENT = 16;
export const SUB_INDENT = 14;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = {
  w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rels: "http://schemas.openxmlformats.org/package/2006/relationships",
  office: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
};

/** Collects what a document refers to while its text is written, then its files. */
export class DocxWriter {
  private links: string[] = [];
  /** Numbered lists that start again at 1, one for each entry. */
  private numbered: { start: [number, number] }[] = [];
  private pictures: Uint8Array[] = [];

  /** A link that keeps its own look, so it prints like the PDF. */
  link(href: string | undefined, content: string): string {
    if (!href || !content || !(isSafeHref(href) || href.startsWith("tel:"))) return content;
    this.links.push(href);
    return `<w:hyperlink r:id="link${this.links.length}">${content}</w:hyperlink>`;
  }

  richText(text: RichText, props: RunProps, linkColor: string): string {
    return text
      .map(({ text: words, bold, italic, underline, href }) =>
        this.link(
          href,
          run(words, {
            ...props,
            ...(bold ? { bold } : {}),
            ...(italic ? { italic } : {}),
            ...(underline ? { underline } : {}),
            ...(href ? { color: linkColor } : {}),
          }),
        ),
      )
      .join("");
  }

  /** The list a bullet belongs to. A numbered one is new each time it is asked for. */
  list(style: Exclude<BulletStyle, "none">, start: [number, number] = [1, 1]): number {
    if (style !== "number") return LIST_STYLES.indexOf(style) + 1;
    this.numbered.push({ start });
    return LIST_STYLES.length + this.numbered.length;
  }

  picture({ data, sizePt }: Picture): string {
    this.pictures.push(data);
    const id = this.pictures.length;
    const size = Math.round(sizePt * 12_700);
    return `<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${size}" cy="${size}"/><wp:docPr id="${id}" name="Photo" descr="Photo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Photo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="picture${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${size}" cy="${size}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  private numbering(): string {
    const level = (style: ListStyle, index: number) => {
      const number = style === "number";
      const hanging = number ? LIST_INDENT : 10;
      const format = number ? (index ? "lowerLetter" : "decimal") : "bullet";
      return `<w:lvl w:ilvl="${index}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${number ? `%${index + 1}.` : BULLETS[style]}"/><w:lvlJc w:val="left"/>${paragraphProps({ indent: LIST_INDENT + index * SUB_INDENT, hanging })}</w:lvl>`;
    };
    const kinds = LIST_STYLES.map(
      (style, i) =>
        `<w:abstractNum w:abstractNumId="${i}"><w:multiLevelType w:val="hybridMultilevel"/>${level(style, 0)}${level(style, 1)}</w:abstractNum>`,
    );
    const lists = LIST_STYLES.map(
      (_, i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${i}"/></w:num>`,
    );
    const restarted = this.numbered.map(({ start }, i) => {
      const overrides = start.map(
        (from, index) =>
          `<w:lvlOverride w:ilvl="${index}"><w:startOverride w:val="${from}"/></w:lvlOverride>`,
      );
      return `<w:num w:numId="${LIST_STYLES.length + i + 1}"><w:abstractNumId w:val="${LIST_STYLES.indexOf("number")}"/>${overrides.join("")}</w:num>`;
    });
    return `${XML}<w:numbering xmlns:w="${NS.w}">${[...kinds, ...lists, ...restarted].join("")}</w:numbering>`;
  }

  /** The finished files, ready to be zipped. */
  parts(
    body: string,
    page: PageMetrics,
    fonts: { body: string; heading: string },
    about: { title: string; author: string },
  ): DocxPart[] {
    const relationships = [
      ["styles", "styles", "styles.xml"],
      ["numbering", "numbering", "numbering.xml"],
      ["settings", "settings", "settings.xml"],
      ...this.pictures.map((_, i) => [`picture${i + 1}`, "image", `media/photo${i + 1}.png`]),
    ].map(([id, type, target]) => `<Relationship Id="${id}" Type="${NS.office}/${type}" Target="${target}"/>`);
    const links = this.links.map(
      (href, i) =>
        `<Relationship Id="link${i + 1}" Type="${NS.office}/hyperlink" Target="${escapeXml(href)}" TargetMode="External"/>`,
    );
    const px = (value: number) => twips(value * 0.75);
    const section = `<w:sectPr><w:pgSz w:w="${px(page.widthPx)}" w:h="${px(page.heightPx)}"/><w:pgMar w:top="${px(page.marginYPx)}" w:right="${px(page.marginXPx)}" w:bottom="${px(page.marginYPx)}" w:left="${px(page.marginXPx)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
    const type = (path: string, name: string) =>
      `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-${name}+xml"/>`;
    const word = "officedocument.wordprocessingml";

    return [
      {
        path: "[Content_Types].xml",
        content: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${type("word/document.xml", `${word}.document.main`)}${type("word/styles.xml", `${word}.styles`)}${type("word/numbering.xml", `${word}.numbering`)}${type("word/settings.xml", `${word}.settings`)}${type("docProps/core.xml", "package.core-properties")}</Types>`,
      },
      {
        path: "_rels/.rels",
        content: `${XML}<Relationships xmlns="${NS.rels}"><Relationship Id="document" Type="${NS.office}/officeDocument" Target="word/document.xml"/><Relationship Id="core" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
      },
      {
        path: "docProps/core.xml",
        content: `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(about.title)}</dc:title><dc:creator>${escapeXml(about.author)}</dc:creator></cp:coreProperties>`,
      },
      {
        path: "word/document.xml",
        content: `${XML}<w:document xmlns:w="${NS.w}" xmlns:r="${NS.r}"><w:body>${body}${section}</w:body></w:document>`,
      },
      {
        path: "word/_rels/document.xml.rels",
        content: `${XML}<Relationships xmlns="${NS.rels}">${[...relationships, ...links].join("")}</Relationships>`,
      },
      { path: "word/styles.xml", content: stylesXml(page, fonts) },
      { path: "word/numbering.xml", content: this.numbering() },
      {
        // Without this Word opens the file in the mode of a much older version.
        path: "word/settings.xml",
        content: `${XML}<w:settings xmlns:w="${NS.w}"><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
      },
      ...this.pictures.map((content, i) => ({ path: `word/media/photo${i + 1}.png`, content })),
    ];
  }
}

/**
 * Named styles, so someone who edits the file can change every heading at once,
 * and software can tell a heading from the text below it.
 */
function stylesXml(page: PageMetrics, fonts: { body: string; heading: string }): string {
  const body = wordFont(fonts.body);
  const heading = wordFont(fonts.heading);
  const size = page.fontSize;
  const style = (id: string, name: string, props: ParagraphProps, look: RunProps, next = "Normal") =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="${next}"/><w:qFormat/>${paragraphProps(props)}${runProps(look)}</w:style>`;
  return `${XML}<w:styles xmlns:w="${NS.w}"><w:docDefaults><w:rPrDefault>${runProps({ font: body.name, size, lang: "en-GB" })}</w:rPrDefault><w:pPrDefault>${paragraphProps({ before: 0, after: 0, line: page.lineHeight / body.line })}</w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${[
    style("Title", "Title", { line: 1.1 / heading.line }, {
      font: heading.name,
      bold: true,
      color: page.headingColor,
      size: page.nameSize,
    }),
    style("Subtitle", "Subtitle", {}, { color: META_COLOR, size: size * 0.92 }),
    style("ContactDetails", "Contact Details", {}, { color: "#374151", size: size * 0.92 }),
    style("Heading1", "heading 1", { keepNext: true, outline: 0 }, {
      font: heading.name,
      bold: true,
      color: page.headingColor,
    }),
    style("Heading2", "heading 2", { keepNext: true, outline: 1 }, {
      bold: true,
      color: INK,
      size: size * 1.05,
    }),
    style("Details", "Details", {}, { color: META_COLOR, size: size * 0.92 }),
    style("ListBullet", "List Bullet", {}, {}, "ListBullet"),
  ].join("")}</w:styles>`;
}
