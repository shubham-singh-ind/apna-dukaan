// Browser-only: shrinks a photo before upload (admin PhotoManager). Same settings as the owner app's
// PhotoCompressor: longest side at most 1280 px, JPEG quality 75. Transparent areas become white, and the
// new file has no EXIF data (so no GPS location is shared). The result is what gets previewed and uploaded.

export const MAX_SIDE = 1280;
export const JPEG_QUALITY = 0.75;

export interface CompressedImage {
  blob: Blob;
  /** Original name with a .jpg extension. */
  name: string;
  width: number;
  height: number;
  originalSize: number;
}

export async function compressImage(file: File, maxSide = MAX_SIDE, quality = JPEG_QUALITY): Promise<CompressedImage> {
  const img = await decode(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) throw new Error("Could not compress the image");
    return { blob, name: `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`, width, height, originalSize: file.size };
  } finally {
    img.close();
  }
}

export const ICON_SIDE = 256;

/**
 * Category icons: fit inside 256×256 and save as PNG, keeping transparency. Small images are not
 * enlarged. The result is what gets previewed and uploaded.
 */
export async function resizeIcon(file: File, maxSide = ICON_SIDE): Promise<CompressedImage> {
  const img = await decode(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not resize the icon");
    return { blob, name: `${file.name.replace(/\.[^.]+$/, "") || "icon"}.png`, width, height, originalSize: file.size };
  } finally {
    img.close();
  }
}

/** Decodes with the camera rotation (EXIF orientation) applied. */
async function decode(file: File) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap as CanvasImageSource, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // fall through to <img> (older Safari)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image();
    el.src = url;
    await el.decode();
    return { source: el as CanvasImageSource, width: el.naturalWidth, height: el.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** "620 KB", "8.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
