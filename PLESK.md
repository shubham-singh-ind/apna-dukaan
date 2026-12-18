# Deploying Apna Dukaan on Plesk

The app is a single Next.js server. On Plesk it runs under the **Node.js extension**
(Phusion Passenger), uses a **MySQL** database on the same server, and saves shop
photos to a **folder on disk** (`UPLOAD_DIR`), served at `/uploads/...`.

Keep the Vercel deployment running until step 7 is done.

---

## 1. Create the MySQL database

Plesk → **Websites & Domains** → your domain → **Databases** → **Add Database**

- Type: MySQL, name e.g. `apna_dukaan`, create a user + strong password.
- Note the host (usually `localhost`) and port (`3306`).

Your connection string:

```
mysql://<user>:<password>@localhost:3306/apna_dukaan
```

URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, `/` → `%2F`).

## 2. Put the code on the server

Plesk → your domain → **Git**, add `https://github.com/shubham-singh-ind/apna-dukaan.git`
(branch `master`), deploy to e.g. `/apna-dukaan` (that is,
`/var/www/vhosts/<domain>/apna-dukaan`). If you don't use Git, upload a zip of the repo
**without** `node_modules`, `.next`, `.env` or `.vercel`.

Create the photo folder **outside** the code folder and outside `httpdocs`, in the subscription's
home folder, so redeploys never touch it and the web server can't serve it directly:
`/var/www/vhosts/<domain>/apna-dukaan-uploads` (File Manager → **Home directory** → New Folder).

Careful: if the app folder has the same name as the domain (e.g. `/var/www/vhosts/apnadukaan.co.in/apnadukaan.co.in`),
File Manager paths are easy to misread. After setting `UPLOAD_DIR`, open **`/admin/system`**: it must say the
folder exists and the stored icons/photos are "Found".

## 3. Configure Node.js

Plesk → your domain → **Node.js** → **Enable Node.js**

| Setting | Value |
|---|---|
| Node.js version | 20.x or 22.x (≥ 18.18 required by Next 15) |
| Package manager | npm |
| Application mode | production |
| Application root | `/apna-dukaan` |
| Document root | `/apna-dukaan/public` |
| Application startup file | `server.js` |

**Environment variables:** put them in a file named `.env` in the application root
(File Manager → `/apna-dukaan` → New File → `.env`), one `NAME="value"` per line.
Plesk's **Custom environment variables** reach the running app but are **not** passed to
**Run script** commands, so `prisma db push` would fail with
`Environment variable not found: DATABASE_URL`. A `.env` file works for both, and it's
git-ignored, so pulls won't overwrite it. (Don't set the same names in both places.)

Variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | the MySQL URL from step 1 |
| `JWT_SECRET` | a long random string (`openssl rand -base64 32`) — can reuse the Vercel one so admins stay logged in |
| `JWT_EXPIRES_IN` | `7d` |
| `UPLOAD_DIR` | `/var/www/vhosts/<domain>/apna-dukaan-uploads` (full absolute path, no trailing spaces) |
| `NEXT_PUBLIC_APP_URL` | `https://<your-domain>` |

## 4. Install, create tables, build

In the Node.js panel use **Run script**. It runs `npm run <what you type>`, so type
only the script name, one at a time:

1. `plesk:install` — installs packages *including* dev dependencies (`prisma`,
   TypeScript, Tailwind are needed to build; the plain **NPM install** button skips
   them in production mode)
2. `db:push` — creates the tables in MySQL
3. `build`

Then click **Restart App**. Check `https://<domain>/api/health`.

> If you have SSH access, the same thing is
> `cd ~/apna-dukaan && npm install --include=dev && npm run db:push && npm run build`.

## 5. Copy the data and photos from Supabase (one time)

The Plesk server's firewall blocks outgoing connections to Supabase (ports 5432/6543 give
`ECONNREFUSED`), so this happens in two steps: export on your own computer, import on the
server. All IDs are kept, so `/shop/<id>` links keep working. Both steps are safe to re-run.

**On your computer**, from the project folder:

```
SOURCE_DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres" npm run db:export-supabase
```

(Supabase → **Connect** → **Session pooler**; encode `@` in the password as `%40`.)
This writes `supabase-export/` with `data.json` and every photo. Zip that folder.
It contains admin password hashes, so it is git-ignored. Don't commit or share it.

**On the server:**

1. File Manager → application root → upload `supabase-export.zip` → **Extract** so you
   have `<app root>/supabase-export/data.json`.
2. Node.js → **Run script**: `db:import-mysql`
3. It prints export vs MySQL row counts, and every row must match. Photos are copied into `UPLOAD_DIR`.
4. Delete `supabase-export/` and the zip from the server, then **Restart App**.

The admin logins come across too, so you can use the same admin email and password.

## 6. Test on the Plesk server before switching DNS

If the domain still points to Vercel, test with a temporary Plesk preview URL or a
subdomain. Check:

- [ ] Home page, `/shops`, search (case-insensitive: "milk" finds "Milk")
- [ ] A shop page shows its photos (image URLs start with `/uploads/`)
- [ ] `/shop/<id>/og` renders the share image with the photo
- [ ] Admin login, upload a photo, delete a photo
- [ ] `/sitemap.xml` shows your real domain

## 7. Switch the domain, then remove Vercel

1. At your domain registrar / DNS: point the domain's **A record** to the Plesk server IP
   (remove the Vercel `CNAME`/`A` records — `cname.vercel-dns.com` / `76.76.21.21`).
2. Plesk → domain → **SSL/TLS Certificates** → Let's Encrypt (after DNS has propagated).
3. Check everything in step 6 again on the real domain.
4. **Then** remove Vercel: vercel.com → project **apna-dukaan** → Settings → Domains
   (remove the domain) → Settings → Advanced → **Delete Project**.
5. Delete the local `.vercel/` folder.
6. Keep Supabase for a week or two as a backup, then pause/delete that project.

## Redeploying later

Git → **Pull updates** (or upload), then in Node.js → Run script `plesk:install`
(only if dependencies changed), `build`, then **Restart App**. If `schema.prisma`
changed, run `db:push` before building.

## Backups

Plesk Backup Manager covers the MySQL database and files under
`/var/www/vhosts/<domain>/`. That includes `apna-dukaan-uploads`, which is the only
copy of the shop photos. Make sure scheduled backups are on.

## Owner app update (Dec 2026)

This release adds owner accounts and approval status to the schema. After pulling it:
**Run script** `db:push`, then `build`, then **Restart App**. Existing shops keep `status = APPROVED`, so the
site doesn't change. Create owner accounts under **Admin → Owners**.

## Multiple owners per shop (Dec 2026)

Take a database backup first. Then **Run script** `db:push`, then **`db:copy-shop-owners`** (once; it copies
each shop's current owner into the new list and is safe to run again), then `build`, then **Restart App**.
Owners see no shops between `db:push` and `db:copy-shop-owners`, so run them back to back.
This release also adds category icons (`Category.iconUrl`) and category search words (`Category.keywords`),
which the same `db:push` covers. For starter search words (Hinglish + Hindi): **Run script**
`db:seed-keywords` (preview only, prints what each category would get), then run it with `-- --apply` to save
(in Plesk's script box: `db:seed-keywords -- --apply`). Fine-tune them later in Admin → Categories.
