import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error } from "@/lib/api";
import { findOwnedShop, ownerPreflight, ownerRoute, serializeOwnerShop } from "@/lib/owner-api";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1) });

// PUT /api/v1/owner/shops/{id}/photos/order  { ids: [...] } — must list every photo
// of the shop exactly once; the first one becomes the cover. Returns the shop.
export const PUT = ownerRoute<{ id: string }>(async ({ req, owner, params }) => {
  const shop = await findOwnedShop(owner, params.id);
  const { ids } = bodySchema.parse(await req.json());

  const existing = new Set(shop.photos.map((p) => p.id));
  if (ids.length !== existing.size || new Set(ids).size !== ids.length || !ids.every((id) => existing.has(id))) {
    return error("ids must contain every photo of this shop exactly once.", 422);
  }

  await prisma.$transaction(ids.map((id, sort) => prisma.shopPhoto.update({ where: { id }, data: { sort } })));
  return ok(await serializeOwnerShop(await findOwnedShop(owner, shop.id)));
});

export const OPTIONS = ownerPreflight;
