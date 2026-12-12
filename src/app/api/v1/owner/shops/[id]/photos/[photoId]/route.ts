import { prisma } from "@/lib/db";
import { ok } from "@/lib/api";
import { deleteShopPhotoByUrl } from "@/lib/storage";
import { NotFoundError, findOwnedShop, ownerPreflight, ownerRoute } from "@/lib/owner-api";

// DELETE /api/v1/owner/shops/{id}/photos/{photoId}
export const DELETE = ownerRoute<{ id: string; photoId: string }>(async ({ owner, params }) => {
  const shop = await findOwnedShop(owner, params.id);
  const photo = await prisma.shopPhoto.findFirst({ where: { id: params.photoId, shopId: shop.id } });
  if (!photo) throw new NotFoundError("Photo not found");

  await prisma.shopPhoto.delete({ where: { id: photo.id } });
  await deleteShopPhotoByUrl(photo.url);
  return ok({ id: photo.id });
});

export const OPTIONS = ownerPreflight;
