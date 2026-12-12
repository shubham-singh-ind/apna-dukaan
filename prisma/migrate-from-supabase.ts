/**
 * One-time copy: Supabase (Postgres + Storage)  ->  MySQL + local UPLOAD_DIR.
 *
 *   SOURCE_DATABASE_URL  Supabase Postgres, DIRECT connection (port 5432)
 *   DATABASE_URL         the new MySQL database (tables created via `prisma db push`)
 *   UPLOAD_DIR           where photos are saved (default ./uploads)
 *
 *   npx tsx prisma/migrate-from-supabase.ts
 *
 * Keeps every ID, so links like /shop/<id> keep working. Safe to re-run:
 * rows that already exist are skipped and photos already on disk aren't re-downloaded.
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";
import { PrismaClient } from "@prisma/client";

const source = process.env.SOURCE_DATABASE_URL;
if (!source) throw new Error("Set SOURCE_DATABASE_URL to the Supabase Postgres direct URL.");
if (!process.env.DATABASE_URL?.startsWith("mysql")) {
  throw new Error("DATABASE_URL must point at the new MySQL database.");
}

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");
const BUCKET_MARKER = /\/storage\/v1\/object\/public\/[^/]+\/(.+)$/;

const pg = new Client({ connectionString: source, ssl: { rejectUnauthorized: false } });
const prisma = new PrismaClient();

async function rows<T>(table: string): Promise<T[]> {
  const res = await pg.query(`SELECT * FROM "${table}"`);
  return res.rows as T[];
}

/** Download a Supabase Storage public URL into UPLOAD_DIR; return the new /uploads/ path. */
async function localize(url: string | null): Promise<string | null> {
  if (!url) return url;
  const m = url.match(BUCKET_MARKER);
  if (!m) return url; // external URL — leave as is
  const key = decodeURIComponent(m[1]);
  const full = path.resolve(UPLOAD_DIR, key);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw new Error(`Bad storage key: ${key}`);

  const exists = await stat(full).then(() => true, () => false);
  if (!exists) {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`  ! could not download ${url} (${res.status}) — keeping old URL`);
      return url;
    }
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, new Uint8Array(await res.arrayBuffer()));
  }
  return `/uploads/${key}`;
}

async function main() {
  await pg.connect();

  // Parents before children (foreign keys).
  const categories = await rows<any>("Category");
  console.log(`Category: ${categories.length}`);
  await prisma.category.createMany({ data: categories, skipDuplicates: true });

  const localities = await rows<any>("Locality");
  console.log(`Locality: ${localities.length}`);
  await prisma.locality.createMany({ data: localities, skipDuplicates: true });

  const admins = await rows<any>("Admin");
  console.log(`Admin: ${admins.length}`);
  await prisma.admin.createMany({ data: admins, skipDuplicates: true });

  const shops = await rows<any>("Shop");
  console.log(`Shop: ${shops.length}`);
  await prisma.shop.createMany({ data: shops, skipDuplicates: true });

  const photos = await rows<any>("ShopPhoto");
  console.log(`ShopPhoto: ${photos.length} (downloading images to ${UPLOAD_DIR})`);
  for (const p of photos) p.url = await localize(p.url);
  await prisma.shopPhoto.createMany({ data: photos, skipDuplicates: true });

  const updates = await rows<any>("StockUpdate");
  console.log(`StockUpdate: ${updates.length}`);
  for (const u of updates) u.imageUrl = await localize(u.imageUrl);
  await prisma.stockUpdate.createMany({ data: updates, skipDuplicates: true });

  const owners = await rows<any>("Owner");
  console.log(`Owner: ${owners.length}`);
  await prisma.owner.createMany({ data: owners, skipDuplicates: true });

  // Verify counts match.
  const checks: [string, number, number][] = [
    ["Category", categories.length, await prisma.category.count()],
    ["Locality", localities.length, await prisma.locality.count()],
    ["Admin", admins.length, await prisma.admin.count()],
    ["Shop", shops.length, await prisma.shop.count()],
    ["ShopPhoto", photos.length, await prisma.shopPhoto.count()],
    ["StockUpdate", updates.length, await prisma.stockUpdate.count()],
    ["Owner", owners.length, await prisma.owner.count()],
  ];
  console.log("\nTable        source  mysql");
  for (const [t, a, b] of checks) {
    console.log(`${t.padEnd(12)} ${String(a).padStart(6)} ${String(b).padStart(6)}${a === b ? "" : "  <-- MISMATCH"}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pg.end();
    await prisma.$disconnect();
  });
