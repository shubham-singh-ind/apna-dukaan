import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { publicOwner } from "@/lib/owner-auth";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  isActive: z.boolean().optional(),
  /** Reset password: also signs the owner out on every device. */
  password: z.string().min(8, "Password must be at least 8 characters").max(200).optional(),
});

// PUT /api/v1/admin/owners/{id}
// Deactivating or resetting the password bumps tokenVersion (signs out everywhere).
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { id } = await params;
    const { password, ...data } = updateSchema.parse(await req.json());
    const signOut = password !== undefined || data.isActive === false;
    const owner = await prisma.owner.update({
      where: { id },
      data: {
        ...data,
        ...(password !== undefined ? { passwordHash: await hashPassword(password) } : {}),
        ...(signOut ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    return ok({ ...publicOwner(owner), isActive: owner.isActive });
  } catch (e) {
    return handleError(e);
  }
}
