import { z } from "zod";
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { weeklyHoursSchema } from "@/lib/open-status";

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
  /** Weekly schedule (see lib/open-status.ts); null clears it. */
  weeklyHours: weeklyHoursSchema.nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
});

export const ownerCreateShopSchema = ownerEditableShopSchema;
export const ownerUpdateShopSchema = ownerEditableShopSchema.partial();

/**
 * Prisma needs `Prisma.DbNull` (not `null`) to clear a nullable Json column.
 * Pass any parsed shop body through this before create/update.
 */
export function withJsonNulls<T extends { weeklyHours?: unknown }>(data: T) {
  const { weeklyHours, ...rest } = data;
  if (weeklyHours === undefined) return rest;
  return { ...rest, weeklyHours: weeklyHours === null ? Prisma.DbNull : (weeklyHours as Prisma.InputJsonValue) };
}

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

// --- Owners (many per shop, through ShopOwner) -------------------------------------------------------
/** Prisma include for a shop's owner accounts, oldest link first. */
export const SHOP_OWNERS_INCLUDE = {
  owners: {
    orderBy: { createdAt: "asc" },
    select: { owner: { select: { id: true, name: true, username: true } } },
  },
} satisfies Prisma.ShopInclude;

type OwnerLinks = { owners: { owner: { id: string; name: string; username: string } }[] };

/** The shop's owners as plain objects. */
export function shopOwners(shop: OwnerLinks) {
  return shop.owners.map((l) => l.owner);
}

/** "Ramesh", "Ramesh and Sita", "Ramesh, Sita and Arjun" — or "" when there is none. */
export function ownerNames(shop: OwnerLinks): string {
  const names = shop.owners.map((l) => l.owner.name);
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Prisma `where` for shops managed by this owner. */
export function ownedBy(ownerId: string) {
  return { owners: { some: { ownerId } } } satisfies Prisma.ShopWhereInput;
}
