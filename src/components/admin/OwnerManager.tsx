"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface OwnerRow {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  isActive: boolean;
  shops: { id: string; name: string }[];
}

const blank = { name: "", username: "", password: "", phone: "" };

// Create owner-app accounts, reset passwords, (de)activate. Owners sign in to the
// Flutter app with username + password; there is no self sign-up.
export default function OwnerManager({ owners }: { owners: OwnerRow[] }) {
  const router = useRouter();
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function call(url: string, method: string, body: object) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => null);
      const fieldErrors = b?.error?.details?.fieldErrors as Record<string, string[]> | undefined;
      setError(Object.values(fieldErrors ?? {})[0]?.[0] ?? b?.error?.message ?? `Failed (${res.status})`);
      return false;
    }
    router.refresh();
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await call("/api/v1/admin/owners", "POST", { ...form, phone: form.phone.trim() || null });
    if (ok) {
      setNotice(`Created @${form.username.trim().toLowerCase()}. Share the username and password with the owner.`);
      setForm(blank);
    }
  }

  async function resetPassword(o: OwnerRow) {
    const password = window.prompt(`New password for ${o.name} (min 8 characters).\nThey will be signed out of the app.`);
    if (!password) return;
    if (await call(`/api/v1/admin/owners/${o.id}`, "PUT", { password })) {
      setNotice(`Password for @${o.username} changed. Share it with the owner.`);
    }
  }

  const input = "rounded border px-2 py-1 text-sm";

  return (
    <div className="space-y-4">
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded bg-green-50 p-2 text-sm text-green-700">{notice}</p>}

      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Owner name" className={input} required />
        <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="Username" className={input} required autoCapitalize="none" />
        <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Temporary password" className={input} required minLength={8} />
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className={`${input} w-40`} />
        <button disabled={busy} className="rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50">
          Create owner
        </button>
      </form>

      <ul className="divide-y rounded border">
        {owners.length === 0 && <li className="p-3 text-sm text-gray-500">No owners yet.</li>}
        {owners.map((o) => (
          <li key={o.id} className={`flex flex-wrap items-center justify-between gap-2 p-3 text-sm ${o.isActive ? "" : "bg-gray-50 opacity-70"}`}>
            <span>
              <span className="font-medium">{o.name}</span>
              <span className="ml-2 text-gray-400">@{o.username}{o.phone ? ` · ${o.phone}` : ""}</span>
              {!o.isActive && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs text-gray-600">Inactive</span>}
              <span className="mt-1 block text-xs text-gray-500">
                {o.shops.length === 0
                  ? "No shops — assign one from a shop's edit page."
                  : o.shops.map((s) => (
                      <a key={s.id} href={`/admin/shops/${s.id}/edit`} className="mr-2 text-blue-600 hover:underline">
                        {s.name}
                      </a>
                    ))}
              </span>
            </span>
            <span className="flex gap-3">
              <button disabled={busy} onClick={() => resetPassword(o)} className="text-blue-600 hover:underline">
                Reset password
              </button>
              <button
                disabled={busy}
                onClick={() => call(`/api/v1/admin/owners/${o.id}`, "PUT", { isActive: !o.isActive })}
                className={o.isActive ? "text-red-600 hover:underline" : "text-green-600 hover:underline"}
              >
                {o.isActive ? "Deactivate" : "Activate"}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
