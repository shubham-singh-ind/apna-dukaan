# History

The newest entry comes first. Each entry records what changed, why, and anything a future agent needs to know.
Keep entries short and link to files rather than pasting code.

## 2026-12-14 — Uploads path fixed on the server; PLESK.md fix

- Root cause of the missing photos after the move to apnadukaan.co.in: `UPLOAD_DIR` pointed at the wrong
  path (the app folder shares the domain's name, so File Manager paths were misread). Fixed on the server.
- [PLESK.md](../PLESK.md) no longer suggests `httpdocs` for photos: use `/var/www/vhosts/<domain>/apna-dukaan-uploads`
  and check [`/admin/system`](../src/app/admin/(protected)/system/page.tsx) after setting it.

## 2026-12-14 — Admin "System check" page (domain move)

- After moving to apnadukaan.co.in every `/uploads/…` file returned 404 from our handler: the photos folder
  moved to `/var/www/vhosts/apnadukaan.co.in/httpdocs/apna-dukaan-uploads`, but the running app kept reading the
  old `UPLOAD_DIR`. From outside we couldn't tell why, so: **`/admin/system`** (admin only, not in the nav)
  shows the `UPLOAD_DIR` value as received (quoted, to reveal stray spaces), the folder used, whether it exists
  and is readable/writable, what it contains, whether recent icons/photos from the DB are found there, the
  user the app runs as, the app folder, `NEXT_PUBLIC_APP_URL`, and when the process started (to confirm a restart).
- The owner app's built-in API address is still `https://apnadukaan.store` (lib/core/config.dart); that domain
  no longer serves the site, so installed APKs need it as a Plesk alias or a new APK.

## 2026-12-13 — Category search words (admin), Hindi script and typos in search

- `Category.keywords` (Text, comma-separated; **needs `db:push`**). Admin → Categories → edit (pencil) has a
  **Search words** box; saved tidied (`parseKeywords`: trimmed, lowercased, de-duplicated). The row shows them.
- [lib/search.ts](../src/lib/search.ts): each category is a word group (name + slug + search words) next to the
  built-in Hinglish groups. A query word in a category's group also finds **all shops of that category**
  (`categoryId in …`), even if no text matches.
- Hindi script works: text is NFC-normalised, the nukta is dropped (सब्ज़ी = सब्जी), and vowel signs are kept
  (the old cleanup regex removed them, so Devanagari queries broke).
- Typos: a word not in any list is matched to list words within 1 edit (4–6 letters) or 2 (7+); never against
  shop names. "kiraana" → Grocery, "aushadi" → aushadhi, "mitai" → mithai.
- `searchShops` now returns `{ shops, related }`; "Also searched" shows the category and related words.
- Checked: words saved from the admin UI; दवाई / aushadi / parchun / किराना found the right shops.
- **Starter words:** `npm run db:seed-keywords` previews, `-- --apply` saves
  ([seed-category-keywords.ts](../prisma/seed-category-keywords.ts)). Categories are matched to 19 presets by
  name/slug regex (a category can match several, e.g. "Mobile & Electronics"); words are only added, never
  removed; re-running changes nothing; unmatched categories are listed. Helpers moved to `lib/keywords.ts`
  (no imports) so the script stays light.

## 2026-12-13 — Customer site: brand colours, new home, friendlier search

- **Colours:** Tailwind `brand` (maroon, logo #82021B = `brand-700`) and `cream` (#FDF4E3 = `cream-100`) in
  [tailwind.config.ts](../tailwind.config.ts), chosen by the project owner to match the logo. Public pages use
  them; the admin panel stays indigo.
- **Home** ([page.tsx](../src/app/(public)/page.tsx)): cream hero with the badge, one search box (datalist
  suggestions of categories/areas), quick links Open now / Near me / All shops; category tiles (4 across on a
  phone, uploaded icons); "Open right now" (up to 4, owner-confirmed first, not featured); Featured; areas; three
  "why use it" points. No photo, by choice (fast on cheap phones).
- **Search** ([lib/search.ts](../src/lib/search.ts), [search/page.tsx](../src/app/(public)/search/page.tsx)):
  - every word must match name, category, area, address or description (so "kirana model town" works);
  - Hinglish/related words: "dawai" → medical/chemist/pharmacy, "mithai" → sweets, "sabzi", "kapda"…
    (`SYNONYM_GROUPS`); the page says "Also searched: …";
  - ranked: name > category > area > address/description; the word as typed counts 1.5× a related word;
  - filters as links (zero JS): Open now, category chips, area chips, Clear all; `?near=1` locates and sorts
    nearest first; empty search = browse all; no results → suggestions.
- **Cards** ([ShopCard](../src/components/ShopCard.tsx)) show the open status ("Open now", "Likely closed"…),
  computed on the server by `toCardData` ([lib/shop-cards.ts](../src/lib/shop-cards.ts)), and the category icon.
  Fixed: a tall photo made its card taller (the image grew its aspect-ratio box); it's now absolutely positioned.

## 2026-12-13 — Multiple owners per shop

- New `ShopOwner` join table (`@@id([shopId, ownerId])`, cascades). `Shop.owners` / `Owner.shops` are the links.
- **Deploy:** `npm run db:push` (additive), then **`npm run db:copy-shop-owners`** once: it copies the legacy
  `Shop.ownerId` into ShopOwner (`INSERT IGNORE`, safe to re-run). Until it runs, owners see no shops.
  `Shop.ownerId` is kept but no longer read or written; drop it in a later release.
- Owner API: shops are found with `ownedBy(owner.id)` (`lib/shops.ts`); a shop an owner creates is linked to them.
  Every owner of a shop has the same rights. Response shapes are unchanged, so the app needs no update.
- Admin: `PUT /admin/shops/{id}` takes `ownerIds` (the full list; `[]` = none) instead of `ownerId`. The shop
  edit page lists owners with Remove and an "Add an owner" picker; lists show "Owners: A and B".
- Checked on a copy of the old data: the copy kept the existing link; adding a second owner showed the shop in
  their app; removing an owner gave them 404; unknown ids → 422.

## 2026-12-13 — Admin: one "Map location" box; shop photos keep their top

- **Location:** the admin shop form's Latitude/Longitude inputs are now one box,
  [LocationField](../src/components/admin/LocationField.tsx). It takes "lat, lng" (comma or space, also
  `28.6° N, 77.2° E`) or a Google Maps link, and submits hidden `lat`/`lng` as before (API unchanged).
  - Links are parsed by [lib/geo-link.ts](../src/lib/geo-link.ts): place pin `!3d…!4d…` first, then `?q=`/`query=`/
    `ll=`/`destination=`, `/place|search|dir/lat,lng`, then `@lat,lng` (the map centre).
  - Short share links (`maps.app.goo.gl/…`) go to `POST /api/v1/admin/map-link`
    ([map-link-resolver.ts](../src/lib/map-link-resolver.ts)), which follows redirects through Google hosts only
    (6 hops, 8 s) and reads coordinates from the redirect URLs. **It never reads the page**: without JS, Google's
    page centre is the server's own location (a link to India Gate gave Indore). No coordinates → a clear error.
  - Unreadable text or an unresolved link blocks Save (input validity).
  - Not yet tried with a real `maps.app.goo.gl` link (none to hand); long links and the error paths were checked.
- **Photos:** shop cards and gallery thumbnails crop from the bottom (`object-top`) because the shop's name board is
  usually at the top; the shop page's main photo shows the whole image (`object-contain`) over a blurred copy of
  itself (same URL, one download). The OG image is anchored to the top too.

## 2026-12-13 — Brand logo and favicon

- From the project owner's round badge ("Apna Dukaan Local Shop Finder.png", 1254 px, transparent corners).
- The badge's text is unreadable at tab size, so small uses take only the **map-pin shop mark**, cut out with a
  transparent background:
  - `src/app/favicon.ico` (16/32/48), `src/app/icon.png` (256), `src/app/apple-icon.png` (180, on the badge's cream
    `#FDF4E3`). Next.js adds the `<link>` tags itself.
  - `public/brand/mark.png`: logo in the public header and footer and the admin sidebar.
- `public/brand/logo.png` (full badge, 512 px): admin login page (the `<h1>` is now screen-reader only).
- The site's indigo theme is unchanged; the brand colours are maroon `#82021B` and cream.

## 2026-12-13 — Category icons

- **Why:** categories only had built-in SVG icons chosen by keywords in the slug; the project owner has PNG icons.
- `Category.iconUrl` (nullable). **Deploy needs `npm run db:push`.** Icons are stored on disk like photos, as
  `/uploads/categories/<uuid>.png` ([storage.ts](../src/lib/storage.ts) `uploadCategoryIcon`, max 1 MB).
- Admin → Categories ([CategoryManager](../src/components/admin/CategoryManager.tsx)): click a row's icon to upload
  or change it, ✕ to remove it. **Upload icons in bulk** takes many files and matches each file name to a
  category slug or name (`grocery.png`, `Medical Store.png`); files that match nothing are listed. The browser
  resizes to 256 px PNG with transparency kept (`resizeIcon` in [compress-image.ts](../src/lib/compress-image.ts)).
  Replacing or removing an icon deletes the old file.
- API: `POST`/`DELETE /admin/categories/{id}/icon`. Public `/categories` and the owner shop's `category` include
  `iconUrl` as an **absolute** URL (for the app), or null.
- Public site: `CategoryIcon` in [components/icons.tsx](../src/components/icons.tsx) takes `iconUrl` and shows the
  PNG, falling back to the SVG. It's used on the home grid, the `/shops?category=` heading and the shop page's
  category pill.
- Checked with a local DB in Chrome: bulk upload of 4 files (3 matched, 1 listed as unmatched), stored at 256×256
  RGBA; replace/remove deleted old files; a text file was rejected and the route needs the admin session.

## 2026-12-13 — Admin: photos made smaller before upload

- [lib/compress-image.ts](../src/lib/compress-image.ts) (browser-only) shrinks each photo before upload: longest
  side at most 1280 px, JPEG quality 75, camera rotation applied, transparency → white, no EXIF/GPS. Same settings
  as the owner app's `PhotoCompressor`.
- [PhotoManager](../src/components/admin/PhotoManager.tsx) shows the compressed photos as previews with their size
  while they upload (Waiting / uploading / failed with ✕ to remove), and a summary ("Made smaller for faster
  upload: 7.6 MB → 120 KB"). Big phone photos over 4 MB now upload, because they're compressed first.
- Server limits are unchanged (4 MB, jpeg/png/webp).
- Checked in Chrome: a 7.8 MB 6016×6016 photo was stored as a 1280×1280 JPEG of about 60 KB.

## 2026-12-13 — `openStatus.next` for the app's Hindi

- `OpenStatus` gains `next: { kind, offset, day, time }`, the data behind `detail`, so the owner app can show it
  in Hindi. `detail` is now built from it by `describeNext` in [lib/open-status.ts](../src/lib/open-status.ts);
  the English text is unchanged. The app copies this wording (its `AppText.statusDetail`), so change both together.

## 2026-12-13 — Shop open / closed status and weekly opening hours

- **Why:** customers want to know whether a shop is open before they walk over. Owners tap Open/Closed in the app;
  when they haven't, the weekly hours give a guess.
- **Rules** ([lib/open-status.ts](../src/lib/open-status.ts), decided with the project owner):
  - the owner's Open/Closed counts only on the India-time day it was set and resets at midnight;
  - otherwise the weekly schedule gives **"Likely open" / "Likely closed"**, worded so it's clearly a guess;
  - with neither, no status is shown.
- **Schema:** `Shop.weeklyHours Json?`, `openNow Boolean?`, `openNowSetAt DateTime?`. The old free-text `hours`
  stays as a "timing note" (e.g. "Wednesday weekly off"). **Deploy needs `npm run db:push`.**
- **API:** new owner `PUT /owner/shops/{id}/open-status`. `OwnerShop` gains `weeklyHours`, `openNow`,
  `openNowSetAt`, `openStatus`. Public shop list and detail return `openStatus`. Owner and admin create/edit accept
  `weeklyHours`; clearing it uses `withJsonNulls` (in `lib/shops.ts`) because Prisma needs `Prisma.DbNull` for JSON nulls.
- **Public shop page:** status pill under the name (green pulsing dot when confirmed open), with "Updated by the
  shop today at …" or "Based on the shop's usual hours. Call to confirm." Plus a Mon–Sun **Opening hours** card with
  today highlighted ([components/public/OpenStatus.tsx](../src/components/public/OpenStatus.tsx)). JSON-LD now uses
  `openingHoursSpecification`.
- **Admin:** "Opening hours" card in the shop editor ([WeeklyHoursEditor](../src/components/admin/WeeklyHoursEditor.tsx)):
  per-day times, an optional break, "Copy Monday to every day", "Open 24 hours"; plus the timing note.
- **Checked:** rule cases with a script; curl against a throwaway MySQL (set/clear/expired/24 h/422/404/CORS);
  screenshots of the public page, the admin editor and the app.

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
