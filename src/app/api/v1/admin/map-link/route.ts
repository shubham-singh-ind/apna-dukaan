import { z } from "zod";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { MapLinkError, resolveMapLink } from "@/lib/map-link-resolver";

const bodySchema = z.object({ url: z.string().min(1).max(2000) });

// POST /api/v1/admin/map-link { url } → { lat, lng }
// For Google Maps short links (maps.app.goo.gl), which carry no coordinates until their redirect is followed.
export async function POST(req: Request) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { url } = bodySchema.parse(await req.json());
    return ok(await resolveMapLink(url));
  } catch (e) {
    if (e instanceof MapLinkError) return error(e.message, 422);
    return handleError(e);
  }
}
