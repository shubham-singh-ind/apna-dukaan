import { constants } from "node:fs";
import { access, readdir, stat } from "node:fs/promises";
import os from "node:os";
import { prisma } from "@/lib/db";
import { resolveUploadPath, uploadDir } from "@/lib/storage";
import { Badge, Card, PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

// /admin/system: what the running server actually sees (not linked in the nav). Built to debug the
// Dec 2026 domain move, when photos 404'd because UPLOAD_DIR still pointed at the old vhost folder.
// Admin-only (protected layout); shows paths and settings, never secrets.

async function check(p: string) {
  const s = await stat(p).catch(() => null);
  const can = async (mode: number) => access(p, mode).then(() => true, () => false);
  return { exists: Boolean(s), isDir: Boolean(s?.isDirectory()), read: await can(constants.R_OK), write: await can(constants.W_OK) };
}

export default async function SystemPage() {
  const raw = process.env.UPLOAD_DIR;
  const dir = uploadDir();
  const dirCheck = await check(dir);
  const entries = dirCheck.isDir ? await readdir(dir).catch((e: Error) => [`(can't list: ${e.message})`]) : [];

  // A few stored files from the database, and whether each is found where the site looks for it.
  const [icons, photos] = await Promise.all([
    prisma.category.findMany({ where: { iconUrl: { not: null } }, select: { name: true, iconUrl: true }, take: 3 }),
    prisma.shopPhoto.findMany({ select: { url: true }, take: 3, orderBy: { createdAt: "desc" } }),
  ]);
  const samples = await Promise.all(
    [...icons.map((c) => ({ label: `Icon: ${c.name}`, url: c.iconUrl! })), ...photos.map((p) => ({ label: "Shop photo", url: p.url }))].map(
      async (s) => {
        const full = resolveUploadPath(s.url);
        return { ...s, full, found: full ? (await check(full)).read : false };
      },
    ),
  );

  let user = "?";
  try {
    const u = os.userInfo();
    user = `${u.username} (uid ${u.uid})`;
  } catch {
    // not available on some hosts
  }

  const yes = (ok: boolean, good = "Yes", bad = "No") => <Badge tone={ok ? "green" : "red"}>{ok ? good : bad}</Badge>;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="System check" description="What the running site sees. Use it when photos or icons don't load." />

      <Card title="Photo folder (UPLOAD_DIR)">
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Setting as received</dt>
          <dd className="break-all font-mono text-xs">{raw === undefined ? "(not set: using the default)" : JSON.stringify(raw)}</dd>
          <dt className="text-slate-500">Folder used</dt>
          <dd className="break-all font-mono text-xs">{dir}</dd>
          <dt className="text-slate-500">Exists</dt>
          <dd>{yes(dirCheck.exists && dirCheck.isDir)}</dd>
          <dt className="text-slate-500">Site can read</dt>
          <dd>{yes(dirCheck.read)}</dd>
          <dt className="text-slate-500">Site can write</dt>
          <dd>{yes(dirCheck.write, "Yes", "No: uploads will fail")}</dd>
          <dt className="text-slate-500">Contains</dt>
          <dd className="break-all font-mono text-xs">
            {entries.length ? `${entries.slice(0, 12).join(", ")}${entries.length > 12 ? ` … (${entries.length} items)` : ""}` : "(empty)"}
          </dd>
        </dl>
      </Card>

      <Card title="Stored files" description="Recent files from the database, looked up in the folder above.">
        {samples.length === 0 ? (
          <p className="text-sm text-slate-500">No photos or icons in the database yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {samples.map((s) => (
              <li key={s.url} className="flex items-start gap-3 py-2">
                {yes(s.found, "Found", "Missing")}
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">{s.label}</p>
                  <p className="break-all font-mono text-xs text-slate-500">{s.full ?? s.url}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Server">
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Runs as user</dt>
          <dd className="font-mono text-xs">{user}</dd>
          <dt className="text-slate-500">App folder</dt>
          <dd className="break-all font-mono text-xs">{process.cwd()}</dd>
          <dt className="text-slate-500">NEXT_PUBLIC_APP_URL</dt>
          <dd className="break-all font-mono text-xs">{process.env.NEXT_PUBLIC_APP_URL ?? "(not set)"}</dd>
          <dt className="text-slate-500">Node.js</dt>
          <dd className="font-mono text-xs">{process.version}</dd>
          <dt className="text-slate-500">Started</dt>
          <dd className="text-xs">{new Date(Date.now() - process.uptime() * 1000).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} (India time)</dd>
        </dl>
      </Card>
    </div>
  );
}
