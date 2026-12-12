/**
 * Step 1 of 2 — run on YOUR COMPUTER (the Plesk server can't reach Supabase:
 * its firewall blocks outgoing port 5432/6543).
 *
 * Reads every table from Supabase Postgres, downloads every photo from Supabase
 * Storage, and writes a folder you upload to the server:
 *
 *   supabase-export/data.json        all rows (photo URLs rewritten to /uploads/...)
 *   supabase-export/uploads/<shop>/… the photo files
 *
 *   SOURCE_DATABASE_URL="postgresql://…pooler.supabase.com:5432/postgres" npm run db:export-supabase
 *
 * (Falls back to DATABASE_URL if it's a postgres URL.) Contains admin password
 * hashes — don't commit it; delete it after the import.
 */
import "./load-env"; // must be first: tsx does not read .env
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";

const TABLES = ["Category", "Locality", "Admin", "Shop", "ShopPhoto", "StockUpdate", "Owner"] as const;
const OUT = path.resolve(process.argv[2] || "supabase-export");
const UPLOADS = path.join(OUT, "uploads");
const BUCKET_MARKER = /\/storage\/v1\/object\/public\/[^/]+\/(.+)$/;

const source = [process.env.SOURCE_DATABASE_URL, process.env.DATABASE_URL].find((u) =>
  u?.startsWith("postgres"),
);
if (!source) throw new Error("Set SOURCE_DATABASE_URL to the Supabase Postgres URL.");

// Drop Prisma-only params (?pgbouncer=true&connection_limit=1), which node-postgres
// would send to the server as unknown settings.
const url = new URL(source);
url.search = "";
const pg = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } });

let downloaded = 0;
const failed: string[] = [];

/** Download a Supabase Storage public URL into OUT/uploads; return the new /uploads/ path. */
async function localize(u: string | null): Promise<string | null> {
  if (!u) return u;
  const m = u.match(BUCKET_MARKER);
  if (!m) return u; // external URL — leave as is
  const key = decodeURIComponent(m[1]);
  const full = path.resolve(UPLOADS, key);
  if (!full.startsWith(UPLOADS + path.sep)) throw new Error(`Bad storage key: ${key}`);

  if (!(await stat(full).then(() => true, () => false))) {
    const res = await fetch(u);
    if (!res.ok) {
      failed.push(`${u} (${res.status})`);
      return u; // keep the old URL rather than a broken one
    }
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, new Uint8Array(await res.arrayBuffer()));
    downloaded++;
  }
  return `/uploads/${key}`;
}

async function main() {
  await pg.connect();
  const data: Record<string, any[]> = {};
  for (const t of TABLES) {
    data[t] = (await pg.query(`SELECT * FROM "${t}"`)).rows;
    console.log(`${t.padEnd(12)} ${data[t].length}`);
  }
  for (const p of data.ShopPhoto) p.url = await localize(p.url);
  for (const u of data.StockUpdate) u.imageUrl = await localize(u.imageUrl);

  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, "data.json"), JSON.stringify(data, null, 2));
  console.log(`\nPhotos downloaded: ${downloaded}`);
  if (failed.length) console.warn(`Could not download ${failed.length}:\n  ${failed.join("\n  ")}`);
  console.log(`Wrote ${OUT}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pg.end());
