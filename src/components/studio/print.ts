import { printPages } from "@/lib/export/print-resume";
import { useStudioUi } from "./studio-ui";
import { currentWorkspace } from "./workspace";

/** Print what the preview shows: the resume, or its cover letter. */
export function printPreview(): void {
  const letter = useStudioUi.getState().mode === "letter";
  printPages(currentWorkspace().profile.contact.name, letter ? "cover-letter" : "resume");
}
