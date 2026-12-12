import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";

const bodySchema = z.object({ shopId: z.string().min(1), ids: z.array(z.string().min(1)).min(1) });

// PUT /api/v1/admin/photos/order  { shopId, ids: [...] } — must list every photo of
// the shop exactly once; the first one becomes the cover.
export async function PUT(req: Request) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { shopId, ids } = bodySchema.parse(await req.json());

    const photos = await prisma.shopPhoto.findMany({ where: { shopId }, select: { id: true } });
    const existing = new Set(photos.map((p) => p.id));
    if (ids.length !== existing.size || new Set(ids).size !== ids.length || !ids.every((id) => existing.has(id))) {
      return error("ids must contain every photo of this shop exactly once.", 422);
    }

    await prisma.$transaction(ids.map((id, sort) => prisma.shopPhoto.update({ where: { id }, data: { sort } })));
    return ok({ shopId, ids });
  } catch (e) {
    return handleError(e);
  }
}
