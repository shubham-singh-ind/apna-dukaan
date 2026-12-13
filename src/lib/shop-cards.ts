// Data for <ShopCard> on public lists (home, /shops, /search): the card fields plus the open status,
// computed on the server so the cards need no extra JS.
import type { Prisma } from "@prisma/client";
import { computeOpenStatus } from "@/lib/open-status";
import type { ShopCardData } from "@/components/ShopCard";

export const CARD_INCLUDE = {
  category: { select: { name: true, slug: true, iconUrl: true } },
  locality: { select: { name: true } },
  photos: { orderBy: { sort: "asc" }, take: 1, select: { url: true } },
} satisfies Prisma.ShopInclude;

export type CardRow = Prisma.ShopGetPayload<{ include: typeof CARD_INCLUDE }>;

export function toCardData(shop: CardRow, now = new Date()): ShopCardData {
  const status = computeOpenStatus(shop, now);
  return {
    id: shop.id,
    name: shop.name,
    verified: shop.verified,
    isFeatured: shop.isFeatured,
    lat: shop.lat,
    lng: shop.lng,
    category: shop.category,
    locality: shop.locality,
    photos: shop.photos,
    openStatus: status ? { label: status.label, isOpen: status.isOpen, confirmed: status.confirmed } : null,
  };
}
