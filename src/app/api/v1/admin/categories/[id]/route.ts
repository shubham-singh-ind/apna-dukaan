import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { slugify } from "@/lib/slug";
import { parseKeywords } from "@/lib/keywords";

const bodySchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  /** Comma- or line-separated search words; "" clears them. */
  keywords: z.string().max(4000).nullable().optional(),
});

// PUT /api/v1/admin/categories/{id} — edit and/or toggle active.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    const body = bodySchema.parse(await req.json());

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.slug !== undefined ? { slug: slugify(body.slug) } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.keywords !== undefined ? { keywords: parseKeywords(body.keywords).join(", ") || null } : {}),
      },
    });
    return ok(category);
  } catch (e) {
    return handleError(e);
  }
}
