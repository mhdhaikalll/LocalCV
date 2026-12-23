import { isBlank, type Contact, type ResolvedResume } from "@/lib/model";
import {
  contactItems,
  credentialText,
  entryText,
  joinTexts,
  layoutResume,
  linkText,
  webHref,
  type EntryLine,
  type HeaderTokens,
  type PageMetrics,
  type Piece,
  type ResumeLayout,
  type SectionLayout,
} from "@/lib/render";
import {
  DocxWriter,
  LIST_INDENT,
  META_COLOR,
  SUB_INDENT,
  type DocxPart,
  type Picture,
} from "./writer";
import { AFTER_TABLE, mayBreak, paragraph, run, table, type ParagraphProps, type RunProps } from "./xml";

const SEPARATORS = { bar: " | ", dot: " · ", comma: ", ", space: "   " } as const;
const PT_PER_PX = 0.75;
const PHOTO_GAP = 16;
/** Narrower than this, a name and its dates do not fit side by side. */
const NARROW = 220;

/** The name, headline and contact details, for a resume or its letter. */
export function headerXml(
  writer: DocxWriter,
  contact: Contact,
  header: HeaderTokens,
  width: number,
  photo?: { picture: Picture; place: "above" | "beside" },
): string {
  const align = header.align === "left" ? undefined : header.align;
  const items = contactItems(contact, header.contact).map((item, i) => {
    const separator = i > 0 ? run(SEPARATORS[header.separator]) : "";
    return separator + writer.link(item.href, run(item.text));
  });
  const headline = header.headline ? contact.headline.trim() : "";
  const text = [
    paragraph({ style: "Title", align }, run(contact.name.trim() || "Your Name")),
    ...(headline
      ? [paragraph({ style: "Subtitle", align, before: 2, after: 2 }, run(headline))]
      : []),
    ...(items.length ? [paragraph({ style: "ContactDetails", align }, items.join(""))] : []),
  ].join("");
  if (!photo) return text;
  const { picture, place } = photo;
  if (place === "above") return paragraph({ align, after: 8, line: 1 }, writer.picture(picture)) + text;
  const left = picture.sizePt + PHOTO_GAP;
  // The paragraph after it keeps Word from joining this to a table that follows.
  return (
    table([
      { width: left, content: paragraph({ line: 1 }, writer.picture(picture)) },
      { width: width - left, content: text, middle: true },
    ]) + AFTER_TABLE
  );
}

/** Writes one column of sections. Everything in it is given a width, for dates on the right. */
class ColumnWriter {
  private list: { entryId: string; id: number; next: [number, number] } | undefined;

  constructor(
    private readonly writer: DocxWriter,
    private readonly layout: ResumeLayout,
    private readonly width: number,
    /** Space above the first line, in place of its own. */
    private readonly top: number,
  ) {}

  private get page(): PageMetrics {
    return this.layout.page;
  }

  /** A size only when it differs from the resume's, so the named styles stay in charge. */
  private size(scale: number, of = 1): RunProps {
    return scale === 1 ? {} : { size: this.page.fontSize * scale * of };
  }

  sections(sections: readonly SectionLayout[]): string {
    return sections
      .map((section, s) =>
        section.pieces
          .map((piece, i) => {
            const next = section.pieces[i + 1];
            return this.piece(piece, section, {
              before: s === 0 && i === 0 ? this.top : piece.gap,
              // What the page planner would not split, Word keeps together too.
              keepNext: Boolean(next && (piece.keepWithNext || next.group === piece.group)),
              keepLines: true,
              pageBreakBefore: piece.startOnNewPage,
            });
          })
          .join(""),
      )
      .join("");
  }

  private piece(piece: Piece, section: SectionLayout, place: ParagraphProps): string {
    const { page, writer, layout } = this;
    const { style } = section;
    const align = style.align === "justify" ? "justify" : undefined;
    const text = this.size(style.textSize);

    switch (piece.kind) {
      case "heading": {
        const rule =
          style.headingRule === "accent"
            ? { pt: 1.5, color: page.accentColor }
            : style.headingRule === "thin"
              ? { pt: 1, color: page.headingColor }
              : undefined;
        const size = page.fontSize * style.headingSize;
        const tracking = Number.parseFloat(layout.page.headingTracking ?? "0") * size;
        return paragraph(
          { ...place, style: "Heading1", rule },
          run(piece.title, {
            size,
            tracking,
            // Shown in capitals but stored as typed, so it can be searched and changed back.
            ...(style.headingCase === "upper" ? { caps: true } : {}),
            ...(layout.language === "ms" ? { lang: "ms-MY" } : {}),
          }),
        );
      }

      case "text":
        return paragraph(
          { ...place, align },
          writer.richText(piece.item.text, text, page.accentColor),
        );

      case "entry":
        return this.entry(piece, place);

      case "point":
        return this.point(piece, place);

      case "skills": {
        const { groups, layout: arrangement } = piece;
        const heading = { ...text, bold: true, color: page.headingColor };
        if (arrangement === "inline") {
          return paragraph(place, run(joinTexts(groups.flatMap((group) => group.skills)), text));
        }
        if (arrangement === "lines") {
          const [group] = groups;
          const title = group.title.trim();
          return paragraph(
            place,
            `${title ? run(`${title}:`, heading) + run(" ", text) : ""}${run(joinTexts(group.skills), text)}`,
          );
        }
        const columns = arrangement === "columns-3" ? 3 : 2;
        return this.grid(columns, 14, groups, place, (group, first) => {
          const title = group.title.trim();
          const skills = run(joinTexts(group.skills), text);
          return title
            ? paragraph(first, run(title, heading)) + paragraph({ keepNext: first.keepNext }, skills)
            : paragraph(first, skills);
        });
      }

      case "credential": {
        const { name, rest } = credentialText(piece.item, layout.dateFormat, layout.language);
        const note = piece.item.note.trim();
        const link = piece.item.link ? this.linkLine(piece.item.link, text) : "";
        return this.lines(place, [
          { content: `${run(name, { ...text, bold: true })}${run(rest, text)}` },
          { style: "Details", content: run(note, this.size(style.textSize, 0.92)) },
          { content: link },
        ]);
      }

      case "list":
        return paragraph(place, run(joinTexts(piece.items), text));

      case "references": {
        const small = this.size(style.textSize, 0.92);
        return this.grid(piece.items.length > 1 ? 2 : 1, 18, piece.items, place, (item, first) =>
          this.lines(first, [
            { style: "Heading2", content: run(item.name.trim(), this.size(style.textSize, 1.05)) },
            { content: run(item.role.trim(), text) },
            ...[item.company, item.phone, item.email].map((line) => ({
              style: "Details",
              content: run(line.trim(), small),
            })),
          ]),
        );
      }
    }
  }

  /** Lines that belong together. Only the first carries the space above. */
  private lines(
    { before, pageBreakBefore, ...place }: ParagraphProps,
    lines: { style?: string; props?: ParagraphProps; content: string }[],
  ): string {
    const shown = lines.filter(({ content }) => content);
    return shown
      .map(({ style, props, content }, i) =>
        paragraph(
          {
            ...place,
            ...(i === 0 ? { before, pageBreakBefore } : {}),
            keepNext: place.keepNext || i < shown.length - 1,
            ...(style ? { style } : {}),
            ...props,
          },
          content,
        ),
      )
      .join("");
  }

  private grid<T>(
    columns: number,
    gap: number,
    items: readonly T[],
    place: ParagraphProps,
    draw: (item: T, place: ParagraphProps) => string,
  ): string {
    if (columns === 1) return items.map((item) => draw(item, place)).join("");
    const width = this.width / columns;
    return table(
      Array.from({ length: columns }, (_, i) => ({
        width,
        padRight: i < columns - 1 ? gap : 0,
        content: items[i] === undefined ? "" : draw(items[i], place),
      })),
    );
  }

  private linkLine(link: { url: string; label: string }, props: RunProps): string {
    const href = webHref(link.url.trim());
    const color = href ? { color: this.page.accentColor } : {};
    return this.writer.link(href, run(linkText(link), { ...props, ...color }));
  }

  private entry(
    { entry, style }: Extract<Piece, { kind: "entry" }>,
    place: ParagraphProps,
  ): string {
    const { writer, page, layout } = this;
    const scale = style.textSize;
    const text = this.size(scale);
    const small = this.size(scale, 0.92);
    const align = style.align === "justify" ? ("justify" as const) : undefined;
    const { heading, subheading, dates, below, facts } = entryText(
      entry,
      style,
      layout.dateFormat,
      layout.language,
    );
    const line = (value: EntryLine | null, props: RunProps) =>
      value ? writer.richText(value.text, props, page.accentColor) : "";
    const right = style.dates === "right";
    const apart = !heading || this.width < NARROW;
    const when = dates
      ? run(`${apart ? "" : right ? "\t" : "  "}${dates}`, {
          bold: true,
          color: META_COLOR,
          size: page.fontSize * scale * 0.92,
        })
      : "";
    return this.lines(place, [
      {
        style: "Heading2",
        props: right && when && !apart ? { tab: this.width } : {},
        content: line(heading, this.size(scale, 1.05)) + (apart ? "" : when),
      },
      { style: "Details", content: apart ? when : "" },
      { props: { align }, content: line(subheading, text) },
      { style: "Details", content: run(below, small) },
      ...facts.map((fact) => ({ style: "Details", content: run(fact, small) })),
      {
        props: { align },
        content: isBlank(entry.summary)
          ? ""
          : writer.richText(entry.summary, text, page.accentColor),
      },
      { content: entry.link ? this.linkLine(entry.link, text) : "" },
    ]);
  }

  private point(
    { point, style, number, entryId }: Extract<Piece, { kind: "point" }>,
    place: ParagraphProps,
  ): string {
    const { level } = point;
    const props: ParagraphProps = {
      ...place,
      style: "ListBullet",
      align: style.align === "justify" ? "justify" : undefined,
    };
    if (style.bullet === "none") {
      props.indent = (this.plain.has(entryId) ? 0 : LIST_INDENT) + level * SUB_INDENT;
    } else if (style.bullet === "number") {
      // A new list for each entry, and wherever the count would come out wrong.
      if (this.list?.entryId !== entryId || this.list.next[level] !== number) {
        const start: [number, number] = [1, 1];
        start[level] = number;
        this.list = { entryId, id: this.writer.list("number", start), next: start };
      }
      const next: [number, number] = level === 0 ? [number + 1, 1] : [this.list.next[0], number + 1];
      this.list = { ...this.list, next };
      props.list = { id: this.list.id, level };
    } else {
      props.list = { id: this.writer.list(style.bullet), level };
    }
    return paragraph(
      props,
      this.writer.richText(
        point.text,
        { ...this.size(style.textSize), ...(style.strong ? { bold: true } : {}) },
        this.page.accentColor,
      ),
    );
  }

  /** Entries where no point has a bullet, which print without an indent. */
  private readonly plain = new Set<string>();

  prepare(sections: readonly SectionLayout[]): this {
    const bulleted = new Set<string>();
    for (const { pieces } of sections) {
      for (const piece of pieces) {
        if (piece.kind !== "point") continue;
        if (piece.style.bullet !== "none") bulleted.add(piece.entryId);
        else this.plain.add(piece.entryId);
      }
    }
    for (const id of bulleted) this.plain.delete(id);
    return this;
  }
}

/**
 * A resume as the files inside a .docx. It is written from the same layout as
 * the preview, so order, wording and style agree. Word breaks the pages itself.
 */
export function resumeDocx(resume: ResolvedResume, photo?: Picture): DocxPart[] {
  const layout = layoutResume(resume);
  const { page, spec, sections, contact, header } = layout;
  const writer = new DocxWriter();
  const width = (page.widthPx - page.marginXPx * 2) * PT_PER_PX;
  const shape = header.photo ? spec.header.photo : undefined;
  const top = headerXml(
    writer,
    contact,
    header,
    width,
    shape && photo ? { picture: photo, place: shape.place } : undefined,
  );

  const column = (list: readonly SectionLayout[], columnWidth: number) =>
    new ColumnWriter(writer, layout, columnWidth, page.headerGap).prepare(list).sections(list);
  const inRegion = (region: "main" | "side") => sections.filter((s) => s.region === region);

  let body: string;
  if (spec.side) {
    const { widthPercent, gutterPt, divider } = spec.side;
    const side = (width * widthPercent) / 100;
    body = table([
      { width: side, padRight: gutterPt, content: mayBreak(column(inRegion("side"), side - gutterPt)) },
      {
        width: width - side,
        padLeft: gutterPt,
        content: mayBreak(column(inRegion("main"), width - side - gutterPt)),
        ...(divider ? { divider: { pt: 1, color: page.accentColor } } : {}),
      },
    ]);
  } else {
    body = column(sections, width);
  }
  const name = contact.name.trim();
  const { fontFamily, headingFont } = resume.design;
  return writer.parts(
    `${top}${body}${body.endsWith("</w:tbl>") || !body ? AFTER_TABLE : ""}`,
    page,
    { body: fontFamily, heading: headingFont ?? fontFamily },
    { title: name ? `${name} – Resume` : "Resume", author: name },
  );
}
