import { memo, type CSSProperties, type ReactNode } from "react";
import {
  formatDate,
  isBlank,
  textKey,
  type DateFormat,
  type DateValue,
  type Entry,
} from "@/lib/model";
import {
  webHref,
  type EntryTokens,
  type PageMetrics,
  type Piece,
  type SectionLayout,
} from "@/lib/render";
import { RichTextView } from "./RichTextView";

const META = "#4b5563";
const pt = (value: number) => `${Number(value.toFixed(2))}pt`;

const LIST_STYLES = {
  disc: "disc",
  dash: '"–  "',
  square: "square",
  number: "decimal",
  none: "none",
} as const;

function dateRange(
  entry: { start?: DateValue; end?: DateValue; current?: boolean },
  format: DateFormat,
): string {
  return [
    entry.start && formatDate(entry.start, format),
    entry.current ? "Present" : entry.end && formatDate(entry.end, format),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" – ");
}

function Link({ link, color }: { link: { url: string; label: string }; color: string }) {
  const url = link.url.trim();
  const href = webHref(url);
  const text = link.label.trim() || url;
  if (!text) return null;
  return (
    // Verification addresses are long and unbroken; a side column is narrow.
    <p style={{ margin: 0, overflowWrap: "anywhere" }}>
      {href ? (
        <a href={href} style={{ color, textDecoration: "none" }}>
          {text}
        </a>
      ) : (
        text
      )}
    </p>
  );
}

function EntryHead({
  entry,
  style,
  page,
  dateFormat,
}: {
  entry: Entry;
  style: EntryTokens;
  page: PageMetrics;
  dateFormat: DateFormat;
}) {
  const size = page.fontSize * style.textSize;
  const meta: CSSProperties = { margin: 0, fontSize: pt(size * 0.92), color: META };
  const prose: CSSProperties = { margin: 0, textAlign: style.align };

  const title = isBlank(entry.title) ? null : (
    <span data-edit={`text:${textKey(entry.id, "title")}`}>
      <RichTextView text={entry.title} linkColor={page.accentColor} />
    </span>
  );
  const organisation = entry.organisation.trim() || null;
  const [first, second] =
    style.order === "role" ? [title, organisation] : [organisation, title];
  const heading = first ?? second;
  const subheading = first ? second : null;

  const dates = dateRange(entry, dateFormat);
  const location = style.location ? entry.location.trim() : "";
  const below = [style.dates === "below" ? dates : "", location].filter(Boolean).join(" · ");
  const fields = entry.fields.filter((field) => field.value.trim());
  // "Field of study" reads as part of the degree, not as a labelled fact.
  const factText = (field: (typeof fields)[number]) =>
    field.key === "field" || !field.label.trim()
      ? field.value.trim()
      : `${field.label.trim()}: ${field.value.trim()}`;

  return (
    <>
      {heading || (dates && style.dates !== "below") ? (
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            flexWrap: "wrap",
            columnGap: "8pt",
            ...(style.dates === "right" ? { justifyContent: "space-between" } : {}),
          }}
        >
          {heading ? (
            <h3
              style={{
                margin: 0,
                fontSize: pt(size * 1.05),
                fontWeight: 600,
                color: "#111827",
              }}
            >
              {heading}
            </h3>
          ) : null}
          {dates && style.dates !== "below" ? (
            <span style={{ ...meta, fontWeight: 600, whiteSpace: "nowrap" }}>{dates}</span>
          ) : null}
        </div>
      ) : null}
      {subheading ? <p style={prose}>{subheading}</p> : null}
      {below ? <p style={meta}>{below}</p> : null}
      {fields.length ? (
        style.fields === "inline" ? (
          <p style={meta}>{fields.map(factText).join(" · ")}</p>
        ) : (
          fields.map((field) => (
            <p key={field.key} style={meta}>
              {factText(field)}
            </p>
          ))
        )
      ) : null}
      {isBlank(entry.summary) ? null : (
        <p style={prose} data-edit={`text:${textKey(entry.id, "summary")}`}>
          <RichTextView text={entry.summary} linkColor={page.accentColor} />
        </p>
      )}
      {entry.link ? <Link link={entry.link} color={page.accentColor} /> : null}
    </>
  );
}

function joined(items: readonly { text: string }[]): string {
  return items.map((item) => item.text.trim()).join(", ");
}

interface PieceProps {
  piece: Piece;
  /** Space above; zero at the top of a page. */
  gap: number;
  section: SectionLayout;
  page: PageMetrics;
  dateFormat: DateFormat;
}

function PieceView({ piece, gap, section, page, dateFormat }: PieceProps): ReactNode {
  const { style } = section;
  const box = (
    edit: string,
    children: ReactNode,
    extra?: CSSProperties,
    Tag: "div" | "p" | "h2" = "div",
  ) => (
    <Tag data-piece={piece.id} data-edit={edit} style={{ margin: 0, marginTop: pt(gap), ...extra }}>
      {children}
    </Tag>
  );

  switch (piece.kind) {
    case "heading":
      return box(
        `section:${section.id}`,
        piece.title,
        {
          fontFamily: page.headingFont,
          fontSize: pt(page.fontSize * style.headingSize),
          fontWeight: 700,
          color: page.headingColor,
          textTransform: style.headingCase === "upper" ? "uppercase" : "none",
          letterSpacing: page.headingTracking,
          paddingBottom: "2pt",
          borderBottom:
            style.headingRule === "accent"
              ? `1.5pt solid ${page.accentColor}`
              : style.headingRule === "thin"
                ? `1pt solid ${page.headingColor}`
                : "none",
        },
        "h2",
      );

    case "text":
      return box(
        `text:${piece.item.id}`,
        <RichTextView text={piece.item.text} linkColor={page.accentColor} />,
        { textAlign: style.align },
        "p",
      );

    case "entry":
      return box(
        `item:${piece.entry.id}`,
        <EntryHead entry={piece.entry} style={piece.style} page={page} dateFormat={dateFormat} />,
        { fontSize: pt(page.fontSize * piece.style.textSize) },
      );

    case "skills":
      if (piece.layout === "inline") {
        return box(
          `section:${section.id}`,
          joined(piece.groups.flatMap((group) => group.skills)),
          undefined,
          "p",
        );
      }
      if (piece.layout === "lines") {
        const [group] = piece.groups;
        return box(
          `item:${group.id}`,
          <>
            {group.title.trim() ? (
              <>
                <strong style={{ color: page.headingColor }}>{group.title.trim()}:</strong>{" "}
              </>
            ) : null}
            {joined(group.skills)}
          </>,
          undefined,
          "p",
        );
      }
      return box(
        `section:${section.id}`,
        piece.groups.map((group) => (
          <div key={group.id} data-edit={`item:${group.id}`}>
            {group.title.trim() ? (
              <strong style={{ display: "block", color: page.headingColor }}>
                {group.title.trim()}
              </strong>
            ) : null}
            {joined(group.skills)}
          </div>
        )),
        {
          display: "grid",
          gridTemplateColumns: `repeat(${piece.layout === "columns-3" ? 3 : 2}, minmax(0, 1fr))`,
          columnGap: "14pt",
        },
      );

    case "credential": {
      const { item } = piece;
      const date = item.date ? formatDate(item.date, dateFormat) : "";
      return box(
        `item:${item.id}`,
        <>
          <p style={{ margin: 0 }}>
            {item.name.trim() ? <strong>{item.name.trim()}</strong> : null}
            {item.issuer.trim() ? `${item.name.trim() ? " — " : ""}${item.issuer.trim()}` : ""}
            {date ? ` (${date})` : ""}
          </p>
          {item.note.trim() ? (
            <p style={{ margin: 0, fontSize: "0.92em", color: META }}>{item.note.trim()}</p>
          ) : null}
          {item.link ? <Link link={item.link} color={page.accentColor} /> : null}
        </>,
      );
    }

    case "list":
      return box(`section:${section.id}`, joined(piece.items), undefined, "p");

    case "references":
      return box(
        `section:${section.id}`,
        piece.items.map((item) => (
          <div key={item.id} data-edit={`item:${item.id}`}>
            <h3 style={{ margin: 0, fontSize: "1.05em", fontWeight: 600, color: "#111827" }}>
              {item.name.trim()}
            </h3>
            {item.role.trim() ? <p style={{ margin: 0 }}>{item.role.trim()}</p> : null}
            {[item.company, item.phone, item.email]
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line) => (
                <p
                  key={line}
                  style={{ margin: 0, fontSize: "0.92em", color: META, overflowWrap: "anywhere" }}
                >
                  {line}
                </p>
              ))}
          </div>
        )),
        {
          display: "grid",
          gridTemplateColumns: piece.items.length > 1 ? "1fr 1fr" : "1fr",
          columnGap: "18pt",
        },
      );

    case "point": {
      const { point, style: tokens } = piece;
      const numbered = tokens.bullet === "number";
      return (
        <li
          data-piece={piece.id}
          data-edit={`text:${point.id}`}
          value={numbered ? piece.number : undefined}
          style={{
            marginTop: pt(gap),
            marginLeft: point.level === 1 ? "14pt" : undefined,
            listStyleType:
              numbered && point.level === 1 ? "lower-alpha" : LIST_STYLES[tokens.bullet],
            textAlign: tokens.align,
            fontWeight: tokens.strong ? 600 : undefined,
          }}
        >
          <RichTextView text={point.text} linkColor={page.accentColor} />
        </li>
      );
    }
  }
}

type PointPiece = Extract<Piece, { kind: "point" }>;

/** An entry's title and points that landed on the same page. */
interface Block {
  key: string;
  head?: Piece;
  points: PointPiece[];
}

function toBlocks(pieces: readonly Piece[]): Block[] {
  const blocks: Block[] = [];
  for (const piece of pieces) {
    const last = blocks[blocks.length - 1];
    if (piece.kind !== "point") {
      blocks.push({ key: piece.id, head: piece, points: [] });
    } else if (last?.key === piece.entryId) {
      last.points.push(piece);
    } else {
      blocks.push({ key: piece.entryId, points: [piece] });
    }
  }
  return blocks;
}

/**
 * The part of a section that is on one page. It renders again only when its own
 * content, style or position changes, which is what keeps typing light.
 */
export const ResumeSection = memo(function ResumeSection({
  section,
  from,
  to,
  topOfColumn,
  page,
  dateFormat,
  timeline,
}: {
  section: SectionLayout;
  from: number;
  to: number;
  topOfColumn: boolean;
  page: PageMetrics;
  dateFormat: DateFormat;
  timeline: boolean;
}) {
  const pieces = section.pieces.slice(from, to);
  const top = topOfColumn ? pieces[0] : undefined;
  const view = (piece: Piece) => (
    <PieceView
      key={piece.id}
      piece={piece}
      gap={piece === top ? 0 : piece.gap}
      section={section}
      page={page}
      dateFormat={dateFormat}
    />
  );

  return (
    <section
      data-section={section.id}
      style={{ fontSize: pt(page.fontSize * section.style.textSize) }}
    >
      {toBlocks(pieces).map(({ key, head, points }) => {
        if (head && head.kind !== "entry") return view(head);
        const List = points.some((piece) => piece.style.bullet === "number") ? "ol" : "ul";
        const plain = points.every((piece) => piece.style.bullet === "none");
        const size = (points[0]?.style ?? section.style).textSize;
        return (
          <div
            key={key}
            style={
              timeline
                ? {
                    paddingLeft: "14pt",
                    borderLeft: `1.5pt solid ${page.accentColor}`,
                    // The space above an entry stays outside its line.
                    marginTop: pt(head && head !== top ? head.gap : 0),
                  }
                : undefined
            }
          >
            {timeline && head ? (
              // Not positioned: positioned boxes are painted last, and the text of a
              // PDF is stored in that order, so jobs would follow every heading.
              <span
                aria-hidden
                style={{
                  float: "left",
                  marginLeft: "-18.5pt",
                  marginTop: "3pt",
                  width: "7.5pt",
                  height: "7.5pt",
                  borderRadius: "50%",
                  background: page.accentColor,
                }}
              />
            ) : null}
            {head ? (
              timeline ? (
                <PieceView
                  piece={head}
                  gap={0}
                  section={section}
                  page={page}
                  dateFormat={dateFormat}
                />
              ) : (
                view(head)
              )
            ) : null}
            {points.length ? (
              <List
                style={{
                  margin: 0,
                  paddingLeft: plain ? 0 : "16pt",
                  fontSize: pt(page.fontSize * size),
                }}
              >
                {points.map(view)}
              </List>
            ) : null}
          </div>
        );
      })}
    </section>
  );
});
