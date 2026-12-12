import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Shop photos live on the server's local disk (Plesk). The DB stores only the
// public path, e.g. `/uploads/<shopId>/<uuid>.jpg`; the bytes are served by the
// `src/app/uploads/[...path]` route handler.
//
// UPLOAD_DIR should point OUTSIDE the build output so redeploys never wipe it.
// Default: `<app root>/uploads` (git-ignored).
export const UPLOAD_URL_PREFIX = "/uploads/";
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024;

export function uploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads"));
}

export const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function extFor(type: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

/**
 * Map a public `/uploads/...` URL (or the path segments after `/uploads/`) to an
 * absolute file path inside UPLOAD_DIR. Returns null for anything that would
 * escape the directory (path traversal) or isn't one of our uploads.
 */
export function resolveUploadPath(urlOrSegments: string | string[]): string | null {
  let rel: string;
  if (Array.isArray(urlOrSegments)) {
    rel = urlOrSegments.join("/");
  } else {
    if (!urlOrSegments.startsWith(UPLOAD_URL_PREFIX)) return null;
    rel = urlOrSegments.slice(UPLOAD_URL_PREFIX.length);
  }
  const root = uploadDir();
  const full = path.resolve(root, rel);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

/** Save one image for a shop and return its public URL. Validates type + size. */
export async function uploadShopPhoto(shopId: string, file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(`Unsupported image type: ${file.type || "unknown"} (jpeg, png, webp only)`);
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Image too large (max 4MB).");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(shopId)) throw new Error("Invalid shop id");

  const rel = `${shopId}/${crypto.randomUUID()}.${extFor(file.type)}`;
  const full = resolveUploadPath(UPLOAD_URL_PREFIX + rel);
  if (!full) throw new Error("Invalid upload path");

  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, new Uint8Array(await file.arrayBuffer()));
  return UPLOAD_URL_PREFIX + rel;
}

/** Best-effort removal of a stored file given its public URL. */
export async function deleteShopPhotoByUrl(url: string): Promise<void> {
  const full = resolveUploadPath(url);
  if (!full) return; // not a file we manage
  await unlink(full).catch(() => {});
}

/**
 * For next/og: inline a local upload as a data: URL (Satori can't fetch a
 * relative path, and fetching our own origin from the server is fragile behind
 * a proxy). External URLs are returned unchanged.
 */
export async function imageSrcForOg(url: string): Promise<string | undefined> {
  const full = resolveUploadPath(url);
  if (!full) return url;
  const type = CONTENT_TYPES[path.extname(full).toLowerCase()];
  if (!type) return undefined;
  try {
    const buf = await readFile(full);
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return undefined;
  }
}

/** Make a stored photo URL absolute (for JSON-LD / external consumers). */
export function absoluteUrl(url: string, baseUrl: string): string {
  return url.startsWith("/") ? `${baseUrl}${url}` : url;
}
