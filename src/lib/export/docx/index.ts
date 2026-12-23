import type { DocxPart } from "./writer";

export { letterDocx } from "./letter";
export { resumeDocx } from "./resume";
export type { DocxPart, Picture } from "./writer";

export const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Put the files together. The zip code is only fetched the first time it is needed. */
export async function packDocx(parts: readonly DocxPart[]): Promise<Uint8Array<ArrayBuffer>> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const { path, content } of parts) zip.file(path, content);
  return (await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" })) as Uint8Array<ArrayBuffer>;
}
