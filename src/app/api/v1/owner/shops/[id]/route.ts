import { prisma } from "@/lib/db";
import { ok, error } from "@/lib/api";
import { ownerUpdateShopSchema, checkShopRefs, withJsonNulls } from "@/lib/shops";
import {
  OWNER_SHOP_INCLUDE,
  findOwnedShop,
  ownerPreflight,
  ownerRoute,
  serializeOwnerShop,
} from "@/lib/owner-api";

type P = { id: string };

// GET /api/v1/owner/shops/{id}
export const GET = ownerRoute<P>(async ({ owner, params }) => {
  return ok(await serializeOwnerShop(await findOwnedShop(owner, params.id)));
});

// PATCH /api/v1/owner/shops/{id} — partial edit of owner-editable fields.
// Approved shops change live; editing a REJECTED shop re-submits it (→ PENDING).
export const PATCH = ownerRoute<P>(async ({ req, owner, params }) => {
  const current = await findOwnedShop(owner, params.id);
  const data = ownerUpdateShopSchema.parse(await req.json());
  const refError = await checkShopRefs(data);
  if (refError) return error(refError, 422);

  const resubmit = current.status === "REJECTED" ? { status: "PENDING" as const, rejectedReason: null } : {};
  const shop = await prisma.shop.update({
    where: { id: current.id },
    data: { ...withJsonNulls(data), ...resubmit },
    include: OWNER_SHOP_INCLUDE,
  });
  return ok(await serializeOwnerShop(shop));
});

export const OPTIONS = ownerPreflight;
