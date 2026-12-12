# History

The newest entry comes first. Each entry records what changed, why, and anything a future agent needs to know.
Keep entries short and link to files rather than pasting code.

## 2026-12-12 — Admin panel redesign

- **New look:** indigo on slate, matching the public site and the app. Shared pieces are in
  [components/admin/ui.tsx](../src/components/admin/ui.tsx) and [icons.tsx](../src/components/admin/icons.tsx).
- **Layout:** [AdminNav](../src/components/admin/AdminNav.tsx) is a fixed sidebar with icons, the current section
  highlighted and a pending count. On mobile it becomes a top bar with a drawer. It has **Sign out** (new
  `POST /api/v1/admin/logout`; before this there was no way to sign out) and "View site".
- **Dashboard:**
  - stat cards (live, pending, owners, categories) linking to their pages
  - "no photos" and "no map location" warnings that open a filtered shop list
  - lists of shops waiting for review and recently added shops
- **Shops list:** thumbnails, a single state badge (Live / Pending / Rejected / Hidden), tabs, search
  (name/address/phone) and category/locality filters, all as GET params (`q`, `state`, `category`,
  `locality`, `missing=photos|location`). "Deactivate" is renamed **Hide**, because it's a soft delete.
- **Shop editor:**
  - layout: section cards (Basics, Contact & hours, Location, Visibility) plus a sidebar (Approval & owner, Photos)
  - sticky save bar with unsaved/saved state; edits stay on the page instead of jumping back to the list
  - field errors shown inline; "Check on map" link
  - after creating a shop, you land on the editor with a hint to add photos
- **Photos:** drag-and-drop, several at once, and **Make cover** (new `PUT /api/v1/admin/photos/order`).
- **Approvals:** cards with photos, details, owner and submit date. Rejecting offers quick reasons.
- **Owners:** cards, a "Generate" password button, an inline reset-password form (it replaced `window.prompt`),
  and credentials shown once with **Copy**.
- **Categories / localities:** one shared `CatalogManager`. It shows how many shops use each entry.
- **Login:** branded page with a Show/Hide password toggle.
- **Testing:** on a throwaway MySQL with `next dev`, screenshots taken with headless Chrome over CDP at 1280px and
  390px. Checked with curl: photos/order (200/422/401), logout followed by /admin → 307 to login, and every filter.
  typecheck, lint and build pass.

## 2026-12-12 — Fix: shop photos not showing in the owner app (web)

- Flutter web loads images with XHR, so `/uploads/*` needs CORS too. The route now sends
  `Access-Control-Allow-Origin: *`. That's safe because photos are public and the request carries no credentials.

## 2026-12-12 — Fix: categories/localities blocked by CORS in the owner app

- The Flutter web app showed "You're offline" on the shop form. Chrome blocked `GET /api/v1/categories` and
  `/localities` because those public routes sent no `Access-Control-Allow-Origin`; only `owner/*` routes did.
  Wrapped both in `publicOwnerRoute` and added `OPTIONS = ownerPreflight`.
  **Any public route the app calls must use the owner CORS wrappers.**

## 2026-12-12 — Fix: migration scripts didn't read .env

- `db:import-mysql` failed on Plesk with "DATABASE_URL must point at the MySQL database", because plain `tsx`
  doesn't load `.env` (Next.js and the Prisma CLI do). Added `prisma/load-env.ts`, imported first by both
  migration scripts. Variables that are already set win. **Any new standalone tsx script must import it too.**

## 2026-12-12 — Owner accounts + owner API for the Flutter app (step 1)

- **Schema:** `Owner` now holds username/password accounts created by an admin. It replaces the old, unused
  phone-plus-shopId model. `Shop` gained `ownerId`, `status` (`ShopStatus`: PENDING, APPROVED, REJECTED; default
  APPROVED, so existing shops stay live) and `rejectedReason`.
- **Public site and API** now hide non-approved shops through `PUBLIC_SHOP_WHERE` in `src/lib/shops.ts`. This covers the
  home page, listing, search, shop page, OG image, sitemap, `/api/v1/shops*`.
- **Owner API** `/api/v1/owner/*`: login, me, change password, list, create, get and edit shops, upload, delete and reorder
  photos. Bearer JWT with `aud: "owner"` and `ver` (tokenVersion). Admin cookies and owner tokens can't be swapped.
  Login is rate-limited. CORS is enabled for the Flutter web build. Reference: [API.md](API.md).
- **Admin panel:** `/admin/owners` (create owners, reset passwords, deactivate), `/admin/approvals` (approve,
  or reject with a reason), and an owner and approval panel on the shop edit page. The shop list shows status and owner. The nav shows a pending
  count.
- `import-to-mysql.ts` no longer imports old `Owner` rows, because their shape is incompatible.
- **Verified** against a throwaway MySQL 9 with curl:
  - login: good and bad password, rate limit → 429
  - shop isolation between owners → 404
  - token separation between admin and owner
  - full approve and reject flow, including resubmit
  - photos: upload, reorder, delete
  - CORS: allowed origin, blocked origin
  - signing out on password change and on deactivation

  `next build` also passes.
- **Deploy:** run `db:push` on Plesk, then `build`, then restart. Optionally set `APP_ALLOWED_ORIGINS`.

## 2026-12-12 — Moved hosting from Vercel + Supabase to Plesk + MySQL

- Prisma provider changed to MySQL. Long text columns are `@db.Text`/`VarChar`. Postgres-only `mode: "insensitive"` was removed.
- Photos moved from Supabase Storage to local disk (`UPLOAD_DIR`), served by `/uploads/[...path]`.
  The OG image inlines local photos as data URLs, and JSON-LD uses absolute URLs.
- `server.js` is the Passenger startup file. The deploy guide is [PLESK.md](../PLESK.md). It covers putting env vars in `.env`, because Plesk
  "Run script" doesn't receive the panel's env vars, and the fact that Run script prefixes `npm run`.
- Data migration has two steps because Plesk blocks outgoing connections to Postgres: `export-from-supabase.ts` runs locally and `import-to-mysql.ts` runs
  on the server.

## 2026-07-19 — MVP on Vercel + Supabase (from git log)

- Public listing, shop page, search, "near me" (browser geolocation plus haversine), SEO (JSON-LD, OG images,
  sitemap), GA tag, admin CRUD for shops, categories, localities, photos and stock updates, soft delete.
