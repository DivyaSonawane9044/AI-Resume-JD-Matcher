export const PHOTO_ACCEPT = "image/png,image/jpeg,image/webp";
/** The source can be bigger than the 1 MB server limit: it is cropped and re-encoded before upload. */
export const MAX_SOURCE_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 1024 * 1024;
export const PHOTO_OUTPUT_SIZE = 512;

export function validatePhotoFile(file: File): string | null {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return "Please choose a PNG, JPEG or WebP image.";
  if (file.size > MAX_SOURCE_PHOTO_BYTES) return "That image is larger than 10 MB.";
  return null;
}

/** Draws the centre square of `img`, zoomed in by `zoom` (1 = the largest centred square), onto a size×size canvas. */
export function drawCenterCrop(ctx: CanvasRenderingContext2D, img: HTMLImageElement, size: number, zoom: number) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const side = Math.min(w, h) / Math.max(1, zoom);
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
}

/** Crops and encodes as JPEG, lowering quality if needed to stay under 1 MB. */
export async function cropToBlob(img: HTMLImageElement, zoom: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");
  drawCenterCrop(ctx, img, PHOTO_OUTPUT_SIZE, zoom);
  // JPEG has no transparency: paint white *behind* the image so transparent PNGs don't turn black.
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PHOTO_OUTPUT_SIZE, PHOTO_OUTPUT_SIZE);
  for (const quality of [0.9, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error("That photo is too large even after compressing.");
}
