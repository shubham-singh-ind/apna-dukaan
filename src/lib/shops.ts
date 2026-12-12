import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

/** Filter for anything shown on the public site / public API. */
export const PUBLIC_SHOP_WHERE = {
  isActive: true,
  status: "APPROVED",
} satisfies Prisma.ShopWhereInput;

const optionalText = z.string().trim().max(500).nullable().optional();

/**
 * Fields a shop owner may set (owner app) — also the base of the admin schema.
 * Owners can never set verified / isFeatured / isActive / status / ownerId.
 */
export const ownerEditableShopSchema = z.object({
  name: z.string().trim().min(1).max(120),
  categoryId: z.string().min(1),
  localityId: z.string().min(1),
  address: z.string().trim().min(1).max(500),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  phone: optionalText,
  whatsapp: optionalText,
  hours: optionalText,
  description: z.string().trim().max(5000).nullable().optional(),
});

export const ownerCreateShopSchema = ownerEditableShopSchema;
export const ownerUpdateShopSchema = ownerEditableShopSchema.partial();

/** Friendly 422 message if categoryId / localityId don't exist or are inactive. */
export async function checkShopRefs(data: { categoryId?: string; localityId?: string }): Promise<string | null> {
  if (data.categoryId) {
    const c = await prisma.category.findFirst({ where: { id: data.categoryId, isActive: true } });
    if (!c) return "Please choose a valid category.";
  }
  if (data.localityId) {
    const l = await prisma.locality.findFirst({ where: { id: data.localityId, isActive: true } });
    if (!l) return "Please choose a valid locality.";
  }
  return null;
}
