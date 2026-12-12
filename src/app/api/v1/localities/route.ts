import { prisma } from "@/lib/db";
import { ok } from "@/lib/api";
import { ownerPreflight, publicOwnerRoute } from "@/lib/owner-api";

// GET /api/v1/localities — also used by the owner app, so it sends CORS headers.
export const GET = publicOwnerRoute(async () => {
  const rows = await prisma.locality.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
  return ok(rows);
});

export const OPTIONS = ownerPreflight;
