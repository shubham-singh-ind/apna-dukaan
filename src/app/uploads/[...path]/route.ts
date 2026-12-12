import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONTENT_TYPES, resolveUploadPath } from "@/lib/storage";

// Serves shop photos saved to UPLOAD_DIR by `uploadShopPhoto`.
// (Next only serves `public/` files that existed at build time, so runtime
// uploads need this handler.) File names are random UUIDs and never
// overwritten, so they can be cached forever. Sent with `Access-Control-Allow-Origin: *`
// because the Flutter web app loads images with XHR.
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  const full = resolveUploadPath(segments);
  const type = full && CONTENT_TYPES[path.extname(full).toLowerCase()];
  if (!full || !type) return new Response("Not found", { status: 404 });

  try {
    const body = await readFile(full);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        // Public files; Flutter web fetches images via XHR, which needs CORS.
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
