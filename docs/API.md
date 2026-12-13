# API reference — `/api/v1`

Every response uses one of two shapes: `{ "data": ... }` or `{ "error": { "message": string, "details"?: any } }`.
Validation errors return **422**, and `details` holds Zod's flattened errors (`fieldErrors`).

## Public (no auth)

Only shops with `status = APPROVED` and `isActive = true` are returned.

| Method | Path | Notes |
|---|---|---|
| GET | `/shops?q=&category=<slug>&locality=<id>&page=&pageSize=` | → `{ shops, page, pageSize, total }`, max pageSize 50. Each shop has `openStatus` |
| GET | `/shops/{id}` | with photos, non-expired stock updates and `openStatus` |
| GET | `/categories` | active only; CORS like owner routes. Each has `iconUrl`: absolute URL of the uploaded icon, or null |
| GET | `/localities` | active only; CORS like owner routes |
| GET | `/api/health` | `{ status: "ok" }` |

## Owner app (`Authorization: Bearer <token>`)

Tokens come from login. They're valid for 30 days and become invalid if the owner is deactivated or the password changes.
**401** means sign in again. A shop the owner doesn't own returns **404**.
CORS: origins in `APP_ALLOWED_ORIGINS`, plus any `http://localhost:*` outside production.

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/owner/auth/login` | `{ username, password }` | `{ token, owner }`. Username is case-insensitive. 5 tries per 15 min → 429 |
| GET | `/owner/me` | – | `{ id, name, username, phone, shopCount }` |
| POST | `/owner/me/password` | `{ currentPassword, newPassword (≥8) }` | `{ token }`. Other devices are signed out |
| GET | `/owner/shops` | – | `OwnerShop[]`, newest first, all statuses |
| POST | `/owner/shops` | `{ name, categoryId, localityId, address, lat?, lng?, phone?, whatsapp?, hours?, description? }` | `OwnerShop` with `status: "PENDING"` |
| GET | `/owner/shops/{id}` | – | `OwnerShop` |
| PATCH | `/owner/shops/{id}` | any subset of the create fields (`null` clears optional ones) | `OwnerShop`. A `REJECTED` shop goes back to `PENDING` |
| POST | `/owner/shops/{id}/photos` | multipart `file` (jpeg/png/webp, ≤4 MB, ≤10 photos) | `{ id, url, sort }` |
| DELETE | `/owner/shops/{id}/photos/{photoId}` | – | `{ id }` |
| PUT | `/owner/shops/{id}/photos/order` | `{ ids: string[] }`, every photo exactly once; the first is the cover | `OwnerShop` |

| PUT | `/owner/shops/{id}/open-status` | `{ open: true \| false \| null }`. `null` = go back to the usual hours | `OwnerShop`. Doesn't change `status` |

Use the public `/categories` and `/localities` for pickers. Create/PATCH also take `weeklyHours` (`WeeklyHours`, or
`null` to remove it); bad hours → 422 with a readable message, e.g. "Closing time must be after opening time".

```ts
OwnerShop = {
  id, name, description, address, lat, lng, phone, whatsapp, hours,
  status: "PENDING" | "APPROVED" | "REJECTED", rejectedReason: string | null,
  isActive, verified,
  category: { id, name, slug, iconUrl }, locality: { id, name, pincode, city },
  photos: { id, url /* absolute */, sort }[], coverUrl: string | null,
  publicUrl: string | null /* website URL once approved and active */,
  weeklyHours: WeeklyHours | null,
  openNow: boolean | null      /* the owner's Open/Closed for *today* (India time); null if unset or from an earlier day */,
  openNowSetAt: string | null,
  openStatus: OpenStatus | null,
  createdAt, updatedAt
}

// India time (Asia/Kolkata). 0–2 slots per day, [] = closed. "24:00" only as an end time. No overnight slots.
WeeklyHours = { mon: [["09:00","13:00"],["16:00","21:00"]], tue: [...], …, sun: [] }

// What customers see. Rules in src/lib/open-status.ts.
OpenStatus = {
  isOpen: boolean,
  confirmed: boolean          /* true = set by the owner today; false = guessed from weeklyHours */,
  label: "Open now" | "Closed now" | "Likely open" | "Likely closed",
  detail: string | null       /* "Closes at 9:00 PM", "Open till midnight", "Opens tomorrow at 9:00 AM", … */,
  next: {                     /* `detail` as data, so the app can translate it; null when detail is null */
    kind: "opens" | "closes", offset: number /* days from today */, day: "mon"…"sun", time: "HH:MM"
  } | null,
  setAt: string | null
}
```

## Admin (cookie `ad_admin_session`, from `POST /admin/login`)

| Method | Path | Notes |
|---|---|---|
| POST | `/admin/login` | `{ email, password }`, sets the cookie |
| POST | `/admin/logout` | clears the cookie |
| POST | `/admin/shops` | create (status APPROVED by default) |
| PUT | `/admin/shops/{id}` | edit. Also `ownerIds` (full list of owner accounts; `[]` = none), `status`, `rejectedReason` (required with REJECTED), `weeklyHours` (null clears) |
| DELETE | `/admin/shops/{id}` | soft delete (`isActive=false`) |
| GET, POST | `/admin/owners` | list (with shopCount) and create `{ name, username, password, phone? }`. 409 if the username is taken |
| PUT | `/admin/owners/{id}` | `{ name?, phone?, isActive?, password? }`. A reset or deactivation signs the owner out |
| POST | `/admin/photos`, DELETE `/admin/photos/{id}` | shop photos (multipart `shopId`, `file`) |
| PUT | `/admin/photos/order` | `{ shopId, ids }`: every photo of the shop exactly once, first = cover; else 422 |
| `/admin/categories[/{id}]`, `/admin/localities[/{id}]`, `/admin/updates` | | CRUD |
| POST | `/admin/map-link` | `{ url }` Google Maps link (incl. `maps.app.goo.gl` short links) → `{ lat, lng }`. Follows redirects through Google hosts only; 422 with a message when the link has no exact location |
| POST, DELETE | `/admin/categories/{id}/icon` | POST multipart `file` (png/webp/jpeg, max 1 MB; the admin UI sends a 256 px PNG) sets `iconUrl` and deletes the old file; DELETE goes back to the built-in icon |
