declare module "mammoth/mammoth.browser" {
  export function convertToHtml(
    input: { arrayBuffer: ArrayBuffer },
    options?: { transformDocument?: (document: unknown) => unknown },
  ): Promise<{ value: string; messages: unknown[] }>;
}
