import { prisma } from "@/lib/db";
import { created, error } from "@/lib/api";
import { getBaseUrl } from "@/lib/base-url";
import { absoluteUrl, uploadShopPhoto } from "@/lib/storage";
import { findOwnedShop, ownerPreflight, ownerRoute } from "@/lib/owner-api";

const MAX_PHOTOS = 10;

// POST /api/v1/owner/shops/{id}/photos  (multipart/form-data: file) → photo, appended last
export const POST = ownerRoute<{ id: string }>(async ({ req, owner, params }) => {
  const shop = await findOwnedShop(owner, params.id);
  if (shop.photos.length >= MAX_PHOTOS) {
    return error(`A shop can have at most ${MAX_PHOTOS} photos. Delete one first.`, 422);
  }
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return error("file is required", 422);

  const url = await uploadShopPhoto(shop.id, file);
  const nextSort = shop.photos.reduce((m, p) => Math.max(m, p.sort + 1), 0);
  const photo = await prisma.shopPhoto.create({ data: { shopId: shop.id, url, sort: nextSort } });
  return created({ id: photo.id, url: absoluteUrl(photo.url, await getBaseUrl()), sort: photo.sort });
});

export const OPTIONS = ownerPreflight;
