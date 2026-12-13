# AGENTS.md — Apna Dukaan (web + API)

Read this first. It is the map of the codebase, so you don't have to read the code to find things.
**After every change, update [docs/HISTORY.md](docs/HISTORY.md)** (newest entry first), plus
[docs/API.md](docs/API.md) if an endpoint changed and this file if structure or conventions changed.

## What it is

Hyperlocal shop directory. One Next.js 15 app (App Router) serves:
- **Public site:** home, `/shops`, `/search`, `/shop/[id]`. It is SEO-first and built for low-end Android.
- **Admin panel:** `/admin/*`, with a cookie session.
- **JSON API:** `/api/v1/*`. It has public, admin (cookie) and **owner** (Bearer JWT, used by the Flutter owner app) routes.

The companion Flutter app lives in a separate repo: `~/Documents/engineering/flutter/apna_dukaan_app`
(GitHub `shubham-singh-ind/apna-dukaan-app`). Its architecture is in that repo's `docs/ARCHITECTURE.md`.

## Stack and hosting

- Next.js 15, React 19, Tailwind 3, Zod, Prisma 6 → **MySQL**
- Hosted on **Plesk** (Node.js extension / Passenger, `server.js`). See [PLESK.md](PLESK.md).
  The app moved off Vercel + Supabase in Dec 2026.
- Photos are on **local disk** (`UPLOAD_DIR`). The DB stores relative `/uploads/<shopId>/<uuid>.<ext>`
  paths, served by `src/app/uploads/[...path]/route.ts` (sends `Access-Control-Allow-Origin: *` for Flutter web).

## Where things are

```
prisma/schema.prisma          data model (Category, Locality, Shop, ShopPhoto, StockUpdate, Owner, ShopOwner, Admin; enum ShopStatus)
                              ShopOwner = many owners per shop (Shop.ownerId is legacy, unused; see db:copy-shop-owners)
                              Category.iconUrl = uploaded PNG (`/uploads/categories/…`), null = built-in SVG
                              Shop.weeklyHours (Json), openNow/openNowSetAt (owner's Open/Closed today), hours = free-text note
prisma/seed.ts                default admin + sample data
prisma/export-from-supabase.ts, import-to-mysql.ts   one-time migration (done; keep for reference)
server.js                     Plesk startup file
src/lib/
  shops.ts        PUBLIC_SHOP_WHERE (approved + active), owner-editable Zod schemas, checkShopRefs, withJsonNulls,
                  ownedBy(ownerId), SHOP_OWNERS_INCLUDE / shopOwners / ownerNames
  geo-link.ts     parse "lat, lng" or a Google Maps link (pin `!3d!4d` first); map-link-resolver.ts follows short links (server)
  search.ts       customer search: words × fields, built-in Hinglish groups + Category.keywords (admin), Hindi
                  script, typo tolerance, ranking, open-now filter (searchShops → { shops, related })
  shop-cards.ts   CARD_INCLUDE + toCardData (ShopCard data incl. open status) for public lists
  open-status.ts  weekly-hours schema + computeOpenStatus ("Open now" / "Likely open"…), India time, JSON-LD hours
  owner-auth.ts   owner JWT (aud "owner", ver=tokenVersion), requireOwner(req), publicOwner()
  owner-api.ts    ownerRoute()/publicOwnerRoute() wrappers (auth + CORS + errors), findOwnedShop, serializeOwnerShop
  auth.ts         admin cookie JWT (rejects tokens that have an aud), requireAdmin()
  compress-image.ts  browser-only: shrink photos before upload (1280 px, JPEG 75, no EXIF); resizeIcon (256 px PNG); formatBytes
  storage.ts      disk uploads (shop photos, category icons), resolveUploadPath (traversal-safe), imageSrcForOg, absoluteUrl
  rate-limit.ts   in-memory limiter (single process)
  api.ts          ok/created/error/handleError: { data } | { error: { message, details } }
  base-url.ts     base URL from the request host
src/app/(public)/             public pages
src/app/admin/(protected)/    admin pages (layout runs requireAdmin): shops, approvals, owners, categories, localities,
                              system (/admin/system: upload folder + server check, not in the nav)
src/app/api/v1/               public routes; admin/* (cookie); owner/* (Bearer)
src/components/public/        OpenStatus.tsx (status pill + weekly hours card for /shop/[id])
src/components/admin/         ui.tsx (shared look: btn/input classes, Card, PageHeader, Badge, ShopStateBadge, …),
                              icons.tsx, AdminNav (sidebar + mobile drawer + sign-out), ShopForm, LocationField (lat/lng or map link), WeeklyHoursEditor, PhotoManager,
                              ShopOwnerPanel, OwnerManager, CatalogManager (categories + localities; CategoryManager adds icon upload), …
```

## Rules and conventions

- **Public queries must use `PUBLIC_SHOP_WHERE`.** It requires `status = APPROVED` and `isActive`. Never filter on `isActive` alone.
- **Owner routes:** wrap handlers in `ownerRoute`/`publicOwnerRoute` and `export const OPTIONS = ownerPreflight`.
  Load shops with `findOwnedShop` (or filter with `ownedBy`), which returns 404 for shops the owner doesn't own, and return them with `serializeOwnerShop`
  (absolute photo URLs). Public routes the app also calls (`/categories`, `/localities`) use
  `publicOwnerRoute` + `ownerPreflight` too, for CORS. Owners can't set `verified/isFeatured/isActive/status` or the owner list.
- **Status rules:** owner-created shop → `PENDING`. An owner editing a `REJECTED` shop → back to `PENDING`.
  Admin rejecting a shop requires `rejectedReason`.
- **Signing owners out:** bump `Owner.tokenVersion`. Password change, admin reset and deactivation already do this.
- **Open status:** never compute it by hand; call `computeOpenStatus(shop)` from `lib/open-status.ts`. The owner's
  `openNow` counts only on the India-time day of `openNowSetAt`; otherwise `weeklyHours` gives "Likely open/closed".
  The owner app translates the status from `isOpen/confirmed/next` (its `AppText.statusDetail` copies `describeNext`),
  so wording changes go in both repos.
  Setting a JSON column to null needs `Prisma.DbNull`, so pass update data through `withJsonNulls`.
- **Route files** (`route.ts`) may only export HTTP handlers and route config. Shared code goes in `src/lib`.
- **Auth runs on the Node runtime.** Don't add Edge middleware auth (it broke on Vercel before).
- **MySQL:** `String` maps to VARCHAR(191), so long text needs `@db.Text`/`@db.VarChar(n)`. Search is already
  case-insensitive through the collation, so don't use Prisma `mode: "insensitive"`.
- **Admin UI:** build from `components/admin/ui.tsx` + `components/admin/icons.tsx` (indigo on slate, white
  rounded cards). Don't add one-off button or input styles. Admin list filters are GET params on server pages.
- **Category icons:** always render with `CategoryIcon({slug, iconUrl})` from `components/icons.tsx` (uploaded
  PNG, else the built-in SVG). APIs the app reads return `iconUrl` as an absolute URL.
- **Brand:** `public/brand/mark.png` (pin mark, small sizes) and `public/brand/logo.png` (full round badge);
  favicons are `src/app/favicon.ico`, `icon.png`, `apple-icon.png`. Use the mark below ~64 px.
- **Colours:** customer pages use Tailwind `brand` (maroon) and `cream`; the admin panel uses indigo. Don't mix.
- Public lists render cards from `toCardData` (open status included); search goes through `searchShops`.
- Public pages use plain server components, native `<img>` (no `next/image`) and inline SVG icons. Keep the JS tiny.

## Commands

```
npm run dev | build | typecheck | lint
npm run db:push          # apply schema (no migrations folder; db push is the workflow)
npm run db:seed          # admin@apnadukaan.local / changeme123
npm run db:seed-keywords # starter category search words: preview; add `-- --apply` to save (only adds words)
```

Env vars are listed in [.env.example](.env.example): `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR`,
`NEXT_PUBLIC_APP_URL`, `APP_ALLOWED_ORIGINS`.

## Testing without the real DB

You can start a throwaway MySQL in a temp directory:
`mysqld --initialize-insecure --datadir=…`, then run it on another port and set
`DATABASE_URL=mysql://root@127.0.0.1:<port>/<db>`. Next, run `db:push` and `db:seed`, then `next dev`, and test the API with curl.
This is how the owner API was verified (see HISTORY, 2026-12-12).
