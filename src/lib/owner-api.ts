import type { Owner, Prisma } from "@prisma/client";
import { computeOpenStatus, manualStatusToday, parseWeeklyHours } from "@/lib/open-status";
import { prisma } from "@/lib/db";
import { error, handleError } from "@/lib/api";
import { getBaseUrl } from "@/lib/base-url";
import { OwnerAuthError, requireOwner } from "@/lib/owner-auth";
import { absoluteUrl } from "@/lib/storage";
import { ownedBy } from "@/lib/shops";

// Shared plumbing for every /api/v1/owner/* route: CORS (for the Flutter web
// build), owner auth, error → JSON mapping, ownership checks and the shop JSON shape.

export class NotFoundError extends Error {}

// --- CORS --------------------------------------------------------------------
// Native apps don't need CORS; only the Flutter *web* build does. Allowed:
// origins in APP_ALLOWED_ORIGINS (comma-separated), plus any localhost port
// outside production (`flutter run -d chrome` picks a random port).
function allowedOrigin(req: Request): string | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  const list = (process.env.APP_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes(origin)) return origin;
  if (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return origin;
  }
  return null;
}

function withCors(req: Request, res: Response): Response {
  const origin = allowedOrigin(req);
  if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Vary", "Origin");
  }
  return res;
}

/** `export const OPTIONS = ownerPreflight;` in every owner route. */
export function ownerPreflight(req: Request): Response {
  const res = new Response(null, { status: 204 });
  const origin = allowedOrigin(req);
  if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "Authorization,Content-Type");
    res.headers.set("Access-Control-Max-Age", "86400");
    res.headers.set("Vary", "Origin");
  }
  return res;
}

// --- Route wrappers ------------------------------------------------------------
type Params = Record<string, string | string[]>;
type Ctx<P> = { params: Promise<P> };

function toResponse(e: unknown): Response {
  if (e instanceof OwnerAuthError) return error(e.message, 401);
  if (e instanceof NotFoundError) return error(e.message || "Not found", 404);
  return handleError(e);
}

/** Route that needs a signed-in owner. */
export function ownerRoute<P extends Params = Params>(
  fn: (args: { req: Request; owner: Owner; params: P }) => Promise<Response>,
) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const owner = await requireOwner(req);
      return withCors(req, await fn({ req, owner, params: await ctx.params }));
    } catch (e) {
      return withCors(req, toResponse(e));
    }
  };
}

/** Route without auth (login). */
export function publicOwnerRoute(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return withCors(req, await fn(req));
    } catch (e) {
      return withCors(req, toResponse(e));
    }
  };
}

// --- Shops ---------------------------------------------------------------------
export const OWNER_SHOP_INCLUDE = {
  category: { select: { id: true, name: true, slug: true, iconUrl: true } },
  locality: { select: { id: true, name: true, pincode: true, city: true } },
  photos: { orderBy: { sort: "asc" }, select: { id: true, url: true, sort: true } },
} satisfies Prisma.ShopInclude;

type OwnerShopRow = Prisma.ShopGetPayload<{ include: typeof OWNER_SHOP_INCLUDE }>;

/** Load a shop only if it belongs to `owner`; otherwise 404 (never 403). */
export async function findOwnedShop(owner: Owner, shopId: string): Promise<OwnerShopRow> {
  const shop = await prisma.shop.findFirst({
    where: { id: shopId, ...ownedBy(owner.id) },
    include: OWNER_SHOP_INCLUDE,
  });
  if (!shop) throw new NotFoundError("Shop not found");
  return shop;
}

/** JSON shape of a shop in the owner API. Photo URLs are absolute. */
export async function serializeOwnerShop(shop: OwnerShopRow) {
  const base = await getBaseUrl();
  const photos = shop.photos.map((p) => ({ id: p.id, url: absoluteUrl(p.url, base), sort: p.sort }));
  return {
    id: shop.id,
    name: shop.name,
    description: shop.description,
    address: shop.address,
    lat: shop.lat,
    lng: shop.lng,
    phone: shop.phone,
    whatsapp: shop.whatsapp,
    hours: shop.hours,
    weeklyHours: parseWeeklyHours(shop.weeklyHours),
    // The owner's manual status only while it still counts (today, India time).
    openNow: manualStatusToday(shop),
    openNowSetAt: shop.openNowSetAt,
    openStatus: computeOpenStatus(shop),
    status: shop.status,
    rejectedReason: shop.rejectedReason,
    isActive: shop.isActive,
    verified: shop.verified,
    category: { ...shop.category, iconUrl: shop.category.iconUrl ? absoluteUrl(shop.category.iconUrl, base) : null },
    locality: shop.locality,
    photos,
    coverUrl: photos[0]?.url ?? null,
    publicUrl: shop.status === "APPROVED" && shop.isActive ? `${base}/shop/${shop.id}` : null,
    createdAt: shop.createdAt,
    updatedAt: shop.updatedAt,
  };
}
