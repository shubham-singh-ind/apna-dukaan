import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { withJsonNulls } from "@/lib/shops";
import { weeklyHoursSchema } from "@/lib/open-status";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  localityId: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  phone: z.string().nullable().optional(),
  whatsapp: z.string().nullable().optional(),
  hours: z.string().nullable().optional(),
  weeklyHours: weeklyHoursSchema.nullable().optional(),
  description: z.string().nullable().optional(),
  verified: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  // Owner app: assignment (the full list of owner accounts; [] = none) + approval.
  ownerIds: z.array(z.string().min(1)).max(20).optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  rejectedReason: z.string().trim().max(500).nullable().optional(),
});

// PUT /api/v1/admin/shops/{id}
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    const data = updateSchema.parse(await req.json());
    if (data.status === "REJECTED" && !data.rejectedReason) {
      return error("Give a reason when rejecting — the owner sees it in the app.", 422);
    }
    if (data.status === "APPROVED" || data.status === "PENDING") data.rejectedReason = null;
    const { ownerIds, ...fields } = data;
    const ids = ownerIds ? [...new Set(ownerIds)] : undefined;
    if (ids?.length) {
      const found = await prisma.owner.count({ where: { id: { in: ids } } });
      if (found !== ids.length) return error("Owner not found", 422);
    }
    const shop = await prisma.$transaction(async (tx) => {
      const updated = await tx.shop.update({ where: { id }, data: withJsonNulls(fields) });
      if (ids) {
        await tx.shopOwner.deleteMany({ where: { shopId: id, ownerId: { notIn: ids } } });
        await tx.shopOwner.createMany({ data: ids.map((ownerId) => ({ shopId: id, ownerId })), skipDuplicates: true });
      }
      return updated;
    });
    return ok(shop);
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/admin/shops/{id}
// Soft delete — marks the shop inactive (hidden from the public site) instead
// of removing it, so it can be restored and its photos/updates are preserved.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    await prisma.shop.update({ where: { id }, data: { isActive: false } });
    return ok({ id });
  } catch (e) {
    return handleError(e);
  }
}
