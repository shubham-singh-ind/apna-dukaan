import { prisma } from "@/lib/db";
import { ok, created, error } from "@/lib/api";
import { ownerCreateShopSchema, checkShopRefs, ownedBy, withJsonNulls } from "@/lib/shops";
import { OWNER_SHOP_INCLUDE, ownerPreflight, ownerRoute, serializeOwnerShop } from "@/lib/owner-api";

// GET /api/v1/owner/shops → all of my shops (any status), newest first
export const GET = ownerRoute(async ({ owner }) => {
  const shops = await prisma.shop.findMany({
    where: ownedBy(owner.id),
    include: OWNER_SHOP_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return ok(await Promise.all(shops.map(serializeOwnerShop)));
});

// POST /api/v1/owner/shops → new shop, hidden until an admin approves it
export const POST = ownerRoute(async ({ req, owner }) => {
  const data = ownerCreateShopSchema.parse(await req.json());
  const refError = await checkShopRefs(data);
  if (refError) return error(refError, 422);

  const shop = await prisma.shop.create({
    data: {
      ...withJsonNulls(data),
      owners: { create: { ownerId: owner.id } },
      status: "PENDING",
      verified: false,
      isFeatured: false,
    },
    include: OWNER_SHOP_INCLUDE,
  });
  return created(await serializeOwnerShop(shop));
});

export const OPTIONS = ownerPreflight;
