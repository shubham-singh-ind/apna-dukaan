import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createOwnerToken } from "@/lib/owner-auth";
import { ownerPreflight, ownerRoute } from "@/lib/owner-api";

const bodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(200),
});

// POST /api/v1/owner/me/password → { token }
// Bumps tokenVersion, so every other device is signed out; this device gets a new token.
export const POST = ownerRoute(async ({ req, owner }) => {
  const { currentPassword, newPassword } = bodySchema.parse(await req.json());
  if (!(await verifyPassword(currentPassword, owner.passwordHash))) {
    return error("Current password is wrong.", 400);
  }
  const updated = await prisma.owner.update({
    where: { id: owner.id },
    data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
  });
  return ok({ token: await createOwnerToken(updated) });
});

export const OPTIONS = ownerPreflight;
