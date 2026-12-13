"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Badge, btn, cx, input } from "./ui";
import { PencilIcon, PlusIcon } from "./icons";

export interface CatalogField {
  key: string;
  placeholder: string;
  className?: string;
  /** Only shown when editing (e.g. slug, which is generated on create). */
  editOnly?: boolean;
  /** Multi-line box on its own row (e.g. a category's search words). */
  multiline?: boolean;
  /** Small help text under a multiline box. */
  help?: string;
}

export interface CatalogItem {
  id: string;
  isActive: boolean;
  shops: number;
  [key: string]: string | number | boolean | null;
}

// Shared add / inline-edit / (de)activate list for categories and localities.
// `endpoint` is the admin collection URL; items are PUT to `${endpoint}/{id}`.
export default function CatalogManager({
  endpoint,
  items,
  fields,
  title,
  subtitle,
  noun,
  lead,
  children,
}: {
  endpoint: string;
  items: CatalogItem[];
  fields: CatalogField[];
  title: (item: CatalogItem) => string;
  subtitle: (item: CatalogItem) => string;
  noun: string;
  /** Optional thing at the start of each row (e.g. the category icon). */
  lead?: (item: CatalogItem, setError: (message: string | null) => void) => React.ReactNode;
  /** Optional extra panel between the add form and the list. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const createFields = fields.filter((f) => !f.editOnly);
  const blank = Object.fromEntries(createFields.map((f) => [f.key, ""]));
  const [form, setForm] = useState<Record<string, string>>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});

  async function call(url: string, method: string, body: object) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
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
    const body = Object.fromEntries(createFields.map((f) => [f.key, (form[f.key] ?? "").trim()]));
    if (Object.values(body).some((v) => !v)) return;
    if (await call(endpoint, "POST", body)) setForm(blank);
  }

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}

      <form onSubmit={add} className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {createFields.map((f) => (
          <input
            key={f.key}
            value={form[f.key] ?? ""}
            onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            placeholder={f.placeholder}
            aria-label={f.placeholder}
            required
            className={cx(input, f.className ?? "min-w-40 flex-1")}
          />
        ))}
        <button disabled={busy} className={btn.primary}>
          <PlusIcon className="h-4 w-4" /> Add {noun}
        </button>
      </form>

      {children}

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {items.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-500">No {noun}s yet. Add one above.</li>}
        {items.map((item) => (
          <li key={item.id} className={cx("px-4 py-3 sm:px-5", !item.isActive && "bg-slate-50")}>
            {editId === item.id ? (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await call(`${endpoint}/${item.id}`, "PUT", edit)) setEditId(null);
                }}
              >
                {fields.map((f) =>
                  f.multiline ? (
                    <label key={f.key} className="order-1 basis-full">
                      <span className="mb-1 block text-xs font-medium text-slate-600">{f.placeholder}</span>
                      <textarea
                        value={edit[f.key] ?? ""}
                        onChange={(e) => setEdit({ ...edit, [f.key]: e.target.value })}
                        rows={3}
                        className={cx(input, "resize-y")}
                      />
                      {f.help && <span className="mt-1 block text-xs text-slate-500">{f.help}</span>}
                    </label>
                  ) : (
                    <input
                      key={f.key}
                      value={edit[f.key] ?? ""}
                      onChange={(e) => setEdit({ ...edit, [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      aria-label={f.placeholder}
                      className={cx(input, f.className ?? "min-w-40 flex-1")}
                    />
                  ),
                )}
                <button disabled={busy} className={cx(btn.primary, btn.sm, "order-2")}>Save</button>
                <button type="button" onClick={() => setEditId(null)} className={cx(btn.ghost, btn.sm, "order-2")}>
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-3">
                {lead?.(item, setError)}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cx("font-medium", item.isActive ? "text-slate-900" : "text-slate-500")}>{title(item)}</span>
                    {!item.isActive && <Badge>Inactive</Badge>}
                  </div>
                  <p className="text-sm text-slate-500">{subtitle(item)}</p>
                </div>
                <span className="hidden text-sm text-slate-500 sm:block">
                  {item.shops} shop{item.shops === 1 ? "" : "s"}
                </span>
                <button
                  onClick={() => {
                    setEditId(item.id);
                    setEdit(Object.fromEntries(fields.map((f) => [f.key, String(item[f.key] ?? "")])));
                  }}
                  className={cx(btn.ghost, btn.sm)}
                  title="Edit"
                >
                  <PencilIcon className="h-4 w-4" />
                </button>
                <button
                  disabled={busy}
                  onClick={() => call(`${endpoint}/${item.id}`, "PUT", { isActive: !item.isActive })}
                  className={cx(item.isActive ? btn.ghostDanger : btn.ghost, btn.sm, !item.isActive && "text-emerald-700 hover:bg-emerald-50")}
                >
                  {item.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
