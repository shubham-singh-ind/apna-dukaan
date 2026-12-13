import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok } from "@/lib/api";
import { OWNER_SHOP_INCLUDE, findOwnedShop, ownerPreflight, ownerRoute, serializeOwnerShop } from "@/lib/owner-api";

const bodySchema = z.object({ open: z.boolean().nullable() });

// PUT /api/v1/owner/shops/{id}/open-status  { open: true | false | null }
// The owner's "Open now" / "Closed now" for today (India time); null = go back to
// the usual weekly hours. Doesn't re-submit a rejected shop. Returns the shop.
export const PUT = ownerRoute<{ id: string }>(async ({ req, owner, params }) => {
  const current = await findOwnedShop(owner, params.id);
  const { open } = bodySchema.parse(await req.json());
  const shop = await prisma.shop.update({
    where: { id: current.id },
    data: { openNow: open, openNowSetAt: open === null ? null : new Date() },
    include: OWNER_SHOP_INCLUDE,
  });
  return ok(await serializeOwnerShop(shop));
});

export const OPTIONS = ownerPreflight;
