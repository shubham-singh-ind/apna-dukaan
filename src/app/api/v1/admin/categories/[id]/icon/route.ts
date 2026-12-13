import { prisma } from "@/lib/db";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { deleteUploadByUrl, uploadCategoryIcon } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/v1/admin/categories/{id}/icon  (multipart/form-data: file)
// Saves the icon to disk and sets Category.iconUrl; the previous icon file is deleted.
export async function POST(req: Request, { params }: Ctx) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    const existing = await prisma.category.findUnique({ where: { id }, select: { iconUrl: true } });
    if (!existing) return error("Category not found", 404);

    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return error("file is required", 422);

    const iconUrl = await uploadCategoryIcon(file);
    const category = await prisma.category.update({ where: { id }, data: { iconUrl } });
    if (existing.iconUrl) await deleteUploadByUrl(existing.iconUrl);
    return ok(category);
  } catch (e) {
    return handleError(e);
  }
}

// DELETE /api/v1/admin/categories/{id}/icon — back to the built-in icon.
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    const existing = await prisma.category.findUnique({ where: { id }, select: { iconUrl: true } });
    if (!existing) return error("Category not found", 404);

    const category = await prisma.category.update({ where: { id }, data: { iconUrl: null } });
    if (existing.iconUrl) await deleteUploadByUrl(existing.iconUrl);
    return ok(category);
  } catch (e) {
    return handleError(e);
  }
}
