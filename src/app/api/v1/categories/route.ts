import { prisma } from "@/lib/db";
import { ok } from "@/lib/api";
import { getBaseUrl } from "@/lib/base-url";
import { absoluteUrl } from "@/lib/storage";
import { ownerPreflight, publicOwnerRoute } from "@/lib/owner-api";

// GET /api/v1/categories — also used by the owner app, so it sends CORS headers.
// iconUrl is absolute (or null when the category uses the built-in icon).
export const GET = publicOwnerRoute(async () => {
  const [rows, base] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    getBaseUrl(),
  ]);
  return ok(rows.map((c) => ({ ...c, iconUrl: c.iconUrl ? absoluteUrl(c.iconUrl, base) : null })));
});

export const OPTIONS = ownerPreflight;
