import { SignJWT, jwtVerify } from "jose";
import type { Owner } from "@prisma/client";
import { prisma } from "@/lib/db";

// Owner-app authentication: `Authorization: Bearer <jwt>` (no cookies).
// Tokens carry aud="owner" so they can't be used as admin sessions (and admin
// tokens, which have no aud, fail the audience check here).
const AUDIENCE = "owner";
const TOKEN_TTL = "30d";

export class OwnerAuthError extends Error {
  constructor(message = "Please sign in again.") {
    super(message);
  }
}

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) {
    if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET is not set");
    return new TextEncoder().encode("dev-only-insecure-secret");
  }
  return new TextEncoder().encode(value);
}

export async function createOwnerToken(owner: Pick<Owner, "id" | "tokenVersion">): Promise<string> {
  return new SignJWT({ ver: owner.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setSubject(owner.id)
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(secret());
}

/** Resolve the signed-in owner from the request or throw OwnerAuthError (→ 401). */
export async function requireOwner(req: Request): Promise<Owner> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new OwnerAuthError("Not signed in.");

  let sub: string;
  let ver: unknown;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
    sub = String(payload.sub);
    ver = payload.ver;
  } catch {
    throw new OwnerAuthError();
  }

  const owner = await prisma.owner.findUnique({ where: { id: sub } });
  if (!owner || !owner.isActive || owner.tokenVersion !== ver) throw new OwnerAuthError();
  return owner;
}

/** Public shape of an owner (never includes passwordHash / tokenVersion). */
export function publicOwner(o: Owner) {
  return { id: o.id, name: o.name, username: o.username, phone: o.phone };
}
