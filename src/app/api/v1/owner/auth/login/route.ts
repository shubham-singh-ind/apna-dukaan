import { z } from "zod";
import { prisma } from "@/lib/db";
import { ok, error } from "@/lib/api";
import { verifyPassword } from "@/lib/password";
import { createOwnerToken, publicOwner } from "@/lib/owner-auth";
import { ownerPreflight, publicOwnerRoute } from "@/lib/owner-api";
import { clearRateLimit, clientIp, rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  username: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1),
});

// POST /api/v1/owner/auth/login  { username, password } → { token, owner }
export const POST = publicOwnerRoute(async (req) => {
  const { username, password } = bodySchema.parse(await req.json());

  // 5 attempts per 15 min per IP+username.
  const key = `owner-login:${clientIp(req)}:${username}`;
  if (!rateLimit(key, 5, 15 * 60_000)) {
    return error("Too many attempts. Please wait 15 minutes and try again.", 429);
  }

  const owner = await prisma.owner.findUnique({ where: { username } });
  if (!owner || !owner.isActive || !(await verifyPassword(password, owner.passwordHash))) {
    return error("Wrong username or password.", 401);
  }

  clearRateLimit(key);
  return ok({ token: await createOwnerToken(owner), owner: publicOwner(owner) });
});

export const OPTIONS = ownerPreflight;
