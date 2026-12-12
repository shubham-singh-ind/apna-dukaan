import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, created, error, handleError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { publicOwner } from "@/lib/owner-auth";

const ownerUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, "Username: 3–40 characters, letters, numbers, . _ - only");

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  username: ownerUsernameSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  phone: z.string().trim().max(30).nullable().optional(),
});

// GET /api/v1/admin/owners → owners with their shop counts
export async function GET() {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const owners = await prisma.owner.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { shops: true } } },
    });
    return ok(owners.map((o) => ({ ...publicOwner(o), isActive: o.isActive, shopCount: o._count.shops })));
  } catch (e) {
    return handleError(e);
  }
}

// POST /api/v1/admin/owners  { name, username, password, phone? }
export async function POST(req: Request) {
  try {
    if (!(await getAdminSession())) return error("Unauthorized", 401);
    const { password, ...data } = createSchema.parse(await req.json());
    if (await prisma.owner.findUnique({ where: { username: data.username } })) {
      return error("That username is already taken.", 409);
    }
    const owner = await prisma.owner.create({
      data: { ...data, passwordHash: await hashPassword(password) },
    });
    return created(publicOwner(owner));
  } catch (e) {
    return handleError(e);
  }
}
