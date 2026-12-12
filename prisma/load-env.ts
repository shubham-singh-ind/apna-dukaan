/**
 * Load `.env` from the project root for standalone `tsx` scripts. (Next.js and
 * the Prisma CLI read .env themselves; plain tsx/node does not.) Variables that
 * are already set in the environment win. Import this FIRST in a script.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const file = path.resolve(process.cwd(), ".env");
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    let value = m[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, ""); // strip trailing comment on unquoted values
    }
    process.env[m[1]] = value;
  }
}
