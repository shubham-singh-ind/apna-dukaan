"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Avatar, Badge, Card, EmptyState, btn, cx, hint, input, label } from "./ui";
import { KeyIcon, PlusIcon, StoreIcon, UsersIcon, XIcon } from "./icons";

interface OwnerRow {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  isActive: boolean;
  shops: { id: string; name: string }[];
}

const blank = { name: "", username: "", password: "", phone: "" };

/** Readable temporary password: no 0/O/1/l look-alikes. */
function generatePassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

// Create owner-app accounts, reset passwords, (de)activate. Owners sign in to the
// Flutter app with username + password; there is no self sign-up.
export default function OwnerManager({ owners }: { owners: OwnerRow[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(owners.length === 0);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<React.ReactNode>(null);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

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
    const username = form.username.trim().toLowerCase();
    const password = form.password;
    if (await call("/api/v1/admin/owners", "POST", { ...form, phone: form.phone.trim() || null })) {
      setNotice(<Credentials text={`Account created for ${form.name.trim()}.`} username={username} password={password} />);
      setForm(blank);
      setShowForm(false);
    }
  }

  async function resetPassword(o: OwnerRow) {
    if (await call(`/api/v1/admin/owners/${o.id}`, "PUT", { password: newPassword })) {
      setNotice(<Credentials text={`Password changed for ${o.name}. They've been signed out of the app.`} username={o.username} password={newPassword} />);
      setResetFor(null);
      setNewPassword("");
    }
  }

  async function toggleActive(o: OwnerRow) {
    if (o.isActive && !window.confirm(`Deactivate ${o.name}? They'll be signed out and can't log in to the app.`)) return;
    await call(`/api/v1/admin/owners/${o.id}`, "PUT", { isActive: !o.isActive });
  }

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="green">{notice}</Alert>}

      {showForm ? (
        <Card
          title="New owner account"
          description="Share the username and password with the shop owner so they can sign in to the app."
          actions={
            owners.length > 0 && (
              <button onClick={() => setShowForm(false)} className={cx(btn.ghost, btn.sm)} aria-label="Close">
                <XIcon className="h-4 w-4" />
              </button>
            )
          }
        >
          <form onSubmit={add} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="o-name">Owner name *</label>
              <input id="o-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} required placeholder="Ramesh Kumar" />
            </div>
            <div>
              <label className={label} htmlFor="o-phone">Phone</label>
              <input id="o-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={input} placeholder="Optional" />
            </div>
            <div>
              <label className={label} htmlFor="o-username">Username *</label>
              <input
                id="o-username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, "") })}
                className={input}
                required
                autoCapitalize="none"
                autoComplete="off"
                placeholder="ramesh.kirana"
              />
              <p className={hint}>3–40 characters: letters, numbers, dot, dash, underscore.</p>
            </div>
            <div>
              <label className={label} htmlFor="o-password">Temporary password *</label>
              <div className="flex gap-2">
                <input
                  id="o-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className={cx(input, "font-mono")}
                  required
                  minLength={8}
                  autoComplete="off"
                />
                <button type="button" onClick={() => setForm({ ...form, password: generatePassword() })} className={btn.secondary}>
                  Generate
                </button>
              </div>
              <p className={hint}>At least 8 characters. They can change it in the app.</p>
            </div>
            <div className="sm:col-span-2">
              <button disabled={busy} className={btn.primary}>
                {busy ? "Creating…" : "Create account"}
              </button>
            </div>
          </form>
        </Card>
      ) : (
        <button onClick={() => setShowForm(true)} className={btn.primary}>
          <PlusIcon className="h-4 w-4" /> New owner
        </button>
      )}

      {owners.length === 0 ? (
        <EmptyState icon={<UsersIcon className="h-6 w-6" />} title="No owners yet">
          Create an account above, then assign shops to it from each shop&apos;s page.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {owners.map((o) => (
            <li key={o.id} className={cx("flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm", !o.isActive && "bg-slate-50")}>
              <div className="flex items-start gap-3">
                <Avatar name={o.name} muted={!o.isActive} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-slate-900">{o.name}</p>
                    {!o.isActive && <Badge>Inactive</Badge>}
                  </div>
                  <p className="truncate text-sm text-slate-500">
                    @{o.username}
                    {o.phone ? ` · ${o.phone}` : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex-1">
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">
                  {o.shops.length} shop{o.shops.length === 1 ? "" : "s"}
                </p>
                {o.shops.length === 0 ? (
                  <p className="text-sm text-slate-500">Assign a shop from its edit page.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {o.shops.map((s) => (
                      <Link
                        key={s.id}
                        href={`/admin/shops/${s.id}/edit`}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <StoreIcon className="h-3 w-3" /> {s.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {resetFor === o.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    resetPassword(o);
                  }}
                  className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <label className={label} htmlFor={`pw-${o.id}`}>New password</label>
                  <div className="flex gap-2">
                    <input id={`pw-${o.id}`} autoFocus value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required className={cx(input, "font-mono")} autoComplete="off" />
                    <button type="button" onClick={() => setNewPassword(generatePassword())} className={cx(btn.secondary, btn.sm)}>
                      Generate
                    </button>
                  </div>
                  <p className={hint}>They&apos;ll be signed out of the app on all devices.</p>
                  <div className="flex gap-2">
                    <button disabled={busy || newPassword.length < 8} className={cx(btn.primary, btn.sm)}>Change password</button>
                    <button type="button" onClick={() => setResetFor(null)} className={cx(btn.ghost, btn.sm)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    disabled={busy}
                    onClick={() => {
                      setResetFor(o.id);
                      setNewPassword("");
                    }}
                    className={cx(btn.ghost, btn.sm)}
                  >
                    <KeyIcon className="h-4 w-4" /> Reset password
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => toggleActive(o)}
                    className={cx(o.isActive ? btn.ghostDanger : btn.ghost, btn.sm, "ml-auto", !o.isActive && "text-emerald-700 hover:bg-emerald-50")}
                  >
                    {o.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Credentials({ text, username, password }: { text: string; username: string; password: string }) {
  const [copied, setCopied] = useState(false);
  const message = `Apna Dukaan app login\nUsername: ${username}\nPassword: ${password}`;
  return (
    <div className="space-y-2">
      <p>{text}</p>
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-white/70 px-3 py-2 font-mono text-sm text-slate-800">
        <span>Username: <b>{username}</b></span>
        <span>Password: <b>{password}</b></span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(message).catch(() => null);
            setCopied(true);
          }}
          className="ml-auto font-sans text-xs font-medium text-emerald-800 underline"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-xs">This password isn&apos;t shown again. Share it with the owner now.</p>
    </div>
  );
}
