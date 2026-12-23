import type { Contact } from "@/lib/model";
import type { TemplateSpec } from "@/lib/render";
import type { Picture } from "./docx";

/** Dots for each point, enough for print. */
const SHARPNESS = 4;

/**
 * The photo as the page shows it: moved, zoomed and cut to the template's shape.
 * Undefined when the browser cannot read it, as a file without one is better
 * than no file.
 */
export async function photoImage(
  photo: NonNullable<Contact["photo"]>,
  { sizePt, shape }: NonNullable<TemplateSpec["header"]["photo"]>,
): Promise<Picture | undefined> {
  try {
    const image = new Image();
    image.src = photo.src;
    await image.decode();
    const size = sizePt * SHARPNESS;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    context.beginPath();
    context.roundRect(0, 0, size, size, shape === "circle" ? size / 2 : 8 * SHARPNESS);
    context.clip();
    // The same as `object-fit: cover` with a translate and a scale.
    const cover = size / Math.min(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * cover;
    const height = image.naturalHeight * cover;
    context.translate(size * (0.5 + photo.offsetX / 100), size * (0.5 + photo.offsetY / 100));
    context.scale(photo.zoom, photo.zoom);
    context.beginPath();
    context.rect(-size / 2, -size / 2, size, size);
    context.clip();
    context.drawImage(image, -width / 2, -height / 2, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? { data: new Uint8Array(await blob.arrayBuffer()), sizePt } : undefined;
  } catch {
    return undefined;
  }
}
