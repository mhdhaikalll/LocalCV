const PRINT_ID = "resume-print";

/**
 * Print the sheets of `ResumePages` or `LetterPages` and nothing else.
 *
 * The preview sits inside scrolling, scaled panes that print badly, so its
 * sheets are copied to the end of <body> just before printing. This runs for
 * the browser's own Print command too, so every route gives the same PDF.
 *
 * Margins are padding on each sheet; `@page` has none, which also leaves the
 * browser no room for its own header and footer.
 */
export function installResumePrinting(
  getPages: () => HTMLElement | null,
  getPageSize: () => { width: string; height: string },
): () => void {
  const clean = () => {
    document.getElementById(PRINT_ID)?.remove();
    delete document.body.dataset.printingResume;
  };
  const prepare = () => {
    clean();
    const pages = getPages();
    if (!pages) return;
    const { width, height } = getPageSize();
    const root = document.createElement("div");
    root.id = PRINT_ID;
    const style = document.createElement("style");
    style.textContent = `@page { size: ${width} ${height}; margin: 0; }`;
    root.append(style, pages.cloneNode(true));
    document.body.append(root);
    document.body.dataset.printingResume = "";
  };

  window.addEventListener("beforeprint", prepare);
  window.addEventListener("afterprint", clean);
  return () => {
    window.removeEventListener("beforeprint", prepare);
    window.removeEventListener("afterprint", clean);
    clean();
  };
}

type DocumentKind = "resume" | "cover-letter";

/** A useful file name, e.g. `nur-contoh-resume`. */
export function documentName(name: string, kind: DocumentKind): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return slug ? `${slug}-${kind}` : kind;
}

/** Open the print dialog, which offers the page's title as the file name. */
export function printPages(name: string, kind: DocumentKind): void {
  const title = document.title;
  document.title = documentName(name, kind);
  window.addEventListener("afterprint", () => void (document.title = title), { once: true });
  window.print();
}
