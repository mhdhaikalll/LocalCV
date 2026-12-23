import { downloadFile } from "@/lib/export/download";
import { documentName } from "@/lib/export/print-resume";
import { resolveResume } from "@/lib/model";
import { headerStyle, specOf } from "@/lib/render";
import { announce, setUi, useStudioUi } from "./studio-ui";
import { currentResume, currentWorkspace } from "./workspace";

/** Save what the preview shows as a Word file: the resume, or its cover letter. */
export async function saveAsWord(): Promise<void> {
  const inLetter = useStudioUi.getState().mode === "letter";
  announce("Making the Word file…", "show");
  const resume = currentResume();
  const resolved = resolveResume(currentWorkspace().profile, resume);
  try {
    const { DOCX_TYPE, letterDocx, packDocx, resumeDocx } = await import("@/lib/export/docx");
    const { contact, design } = resolved;
    let parts;
    if (inLetter && resume.coverLetter) {
      parts = letterDocx(resume.coverLetter, resolved);
    } else {
      const shape = headerStyle(design).photo ? specOf(design).header.photo : undefined;
      const { photoImage } = await import("@/lib/export/photo-image");
      parts = resumeDocx(
        resolved,
        shape && contact.photo ? await photoImage(contact.photo, shape) : undefined,
      );
    }
    const name = documentName(contact.name, inLetter ? "cover-letter" : "resume");
    downloadFile(`${name}.docx`, new Blob([await packDocx(parts)], { type: DOCX_TYPE }));
    announce("Word file saved", "show");
  } catch {
    setUi({
      toast: null,
      notice: {
        title: "The Word file could not be made",
        lines: ["Your resume is unchanged. If you are offline, connect once and try again, or save a PDF."],
      },
    });
  }
}
