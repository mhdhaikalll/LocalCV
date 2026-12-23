import { letterBlocks } from "@/lib/cover-letter/blocks";
import type { ResolvedResume } from "@/lib/model";
import { letterPage } from "@/lib/render";
import type { CoverLetter } from "@/lib/schema/cover-letter";
import { headerXml } from "./resume";
import { DocxWriter, type DocxPart } from "./writer";
import { paragraph, run } from "./xml";

/** A cover letter on its resume's letterhead, as the files inside a .docx. */
export function letterDocx(
  letter: CoverLetter,
  { contact, design }: Pick<ResolvedResume, "contact" | "design">,
): DocxPart[] {
  const { page, header } = letterPage(design);
  const writer = new DocxWriter();
  const line = page.fontSize * page.lineHeight;
  const name = contact.name.trim();
  const body = letterBlocks(letter, name).map(({ id, gap, lines }, block) =>
    lines
      .map(({ text, strong, gap: own = 0 }, i) =>
        paragraph(
          {
            // The letterhead has a line of space below it as well.
            before: (i === 0 ? gap + (block === 0 ? 1 : 0) : own) * line,
            keepNext: id === "greeting" || id === "subject" || i < lines.length - 1,
          },
          run(text, strong ? { bold: true } : {}),
        ),
      )
      .join(""),
  );
  const { fontFamily, headingFont } = design;
  return writer.parts(
    headerXml(writer, contact, header, 0) + body.join(""),
    page,
    { body: fontFamily, heading: headingFont ?? fontFamily },
    { title: name ? `${name} – Cover letter` : "Cover letter", author: name },
  );
}
