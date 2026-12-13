import { prisma } from "@/lib/db";
import { ok } from "@/lib/api";
import { publicOwner } from "@/lib/owner-auth";
import { ownerPreflight, ownerRoute } from "@/lib/owner-api";
import { ownedBy } from "@/lib/shops";

// GET /api/v1/owner/me → owner profile + shop count (app start / token check)
export const GET = ownerRoute(async ({ owner }) => {
  const shopCount = await prisma.shop.count({ where: ownedBy(owner.id) });
  return ok({ ...publicOwner(owner), shopCount });
});

export const OPTIONS = ownerPreflight;
