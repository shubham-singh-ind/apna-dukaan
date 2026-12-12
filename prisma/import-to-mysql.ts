/**
 * Step 2 of 2 — run ON THE PLESK SERVER after uploading the folder made by
 * `npm run db:export-supabase` into the application root.
 *
 * Inserts every row into MySQL (same IDs, so /shop/<id> links keep working) and
 * copies the photos into UPLOAD_DIR. Safe to re-run: existing rows and files are
 * skipped. Run `npm run db:push` first so the tables exist.
 *
 *   npm run db:import-mysql            (reads ./supabase-export)
 */
import "./load-env"; // must be first: tsx does not read .env
import { cp, readFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const DIR = path.resolve(process.argv[2] || "supabase-export");
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");

if (!process.env.DATABASE_URL?.startsWith("mysql")) {
  throw new Error("DATABASE_URL must point at the MySQL database (check .env).");
}
const prisma = new PrismaClient();

async function main() {
  const data = JSON.parse(await readFile(path.join(DIR, "data.json"), "utf8"));

  // Parents before children (foreign keys).
  await prisma.category.createMany({ data: data.Category, skipDuplicates: true });
  await prisma.locality.createMany({ data: data.Locality, skipDuplicates: true });
  await prisma.admin.createMany({ data: data.Admin, skipDuplicates: true });
  await prisma.shop.createMany({ data: data.Shop, skipDuplicates: true });
  await prisma.shopPhoto.createMany({ data: data.ShopPhoto, skipDuplicates: true });
  await prisma.stockUpdate.createMany({ data: data.StockUpdate, skipDuplicates: true });
  // Old Supabase `Owner` rows (phone + shopId, no login) don't fit the new owner
  // account model; owners are created fresh from the admin panel instead.

  await cp(path.join(DIR, "uploads"), UPLOAD_DIR, { recursive: true, force: false }).catch((e) => {
    if (e.code !== "ENOENT") throw e; // no photos at all is fine
  });
  console.log(`Photos copied to ${UPLOAD_DIR}`);

  const counts: [string, number][] = [
    ["Category", await prisma.category.count()],
    ["Locality", await prisma.locality.count()],
    ["Admin", await prisma.admin.count()],
    ["Shop", await prisma.shop.count()],
    ["ShopPhoto", await prisma.shopPhoto.count()],
    ["StockUpdate", await prisma.stockUpdate.count()],
  ];
  console.log("\nTable        export  mysql");
  for (const [t, n] of counts) {
    const want = data[t].length;
    console.log(`${t.padEnd(12)} ${String(want).padStart(6)} ${String(n).padStart(6)}${want === n ? "" : "  <-- MISMATCH"}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
