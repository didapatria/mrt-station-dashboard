/** The API takes 100 KB per request; a picture stays well below that. */
const MAX_LENGTH = 70_000;
const STEPS = [
  { side: 512, quality: 0.85 },
  { side: 512, quality: 0.6 },
  { side: 256, quality: 0.7 },
];

/** Shrinks a photo to a small WebP, or JPEG where the browser cannot write WebP. Rejects a file it cannot read. */
export async function shrinkPhoto(file: File): Promise<string> {
  const photo = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  let dataUrl = "";
  for (const { side, quality } of STEPS) {
    const scale = Math.min(1, side / Math.max(photo.width, photo.height));
    canvas.width = Math.max(1, Math.round(photo.width * scale));
    canvas.height = Math.max(1, Math.round(photo.height * scale));
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    dataUrl = canvas.toDataURL("image/webp", quality);
    if (!dataUrl.startsWith("data:image/webp")) {
      // JPEG has no transparency: without this it turns black.
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (dataUrl.length <= MAX_LENGTH) break;
  }
  photo.close();
  return dataUrl;
}
