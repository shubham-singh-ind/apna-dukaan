"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Card, btn, cx, hint, input, label } from "./ui";
import { CheckIcon, ExternalLinkIcon } from "./icons";
import WeeklyHoursEditor from "./WeeklyHoursEditor";
import type { WeeklyHours } from "@/lib/open-status";

interface Option {
  id: string;
  name: string;
}

export interface ShopValues {
  id: string;
  name: string;
  categoryId: string;
  localityId: string;
  address: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  whatsapp: string | null;
  hours: string | null;
  weeklyHours: WeeklyHours | null;
  description: string | null;
  verified: boolean;
  isFeatured: boolean;
}

interface Props {
  categories: Option[];
  localities: Option[];
  /** When provided, the form edits this shop (PUT) instead of creating (POST). */
  shop?: ShopValues;
}

type FieldErrors = Partial<Record<keyof ShopValues, string[]>>;

/** Hidden input from WeeklyHoursEditor: "" = no schedule. */
function parseHoursField(v: FormDataEntryValue | null): WeeklyHours | null {
  const s = String(v ?? "");
  return s ? (JSON.parse(s) as WeeklyHours) : null;
}

// Create/edit shop form, split into section cards with a sticky save bar.
// POSTs to /api/v1/admin/shops (then goes to the edit page so photos can be
// added), or PUTs to /api/v1/admin/shops/{id} and stays on the page.
export default function ShopForm({ categories, localities, shop }: Props) {
  const router = useRouter();
  const isEdit = Boolean(shop);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lat, setLat] = useState(shop?.lat?.toString() ?? "");
  const [lng, setLng] = useState(shop?.lng?.toString() ?? "");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const form = new FormData(e.currentTarget);
    // On edit, blank optional fields are sent as null (clear them); on create
    // they are omitted so the POST schema's `.optional()` is satisfied.
    const empty = isEdit ? null : undefined;
    const num = (v: FormDataEntryValue | null) => {
      const s = String(v ?? "").trim();
      return s === "" ? empty : Number(s);
    };
    const str = (v: FormDataEntryValue | null) => {
      const s = String(v ?? "").trim();
      return s === "" ? empty : s;
    };

    const payload = {
      name: String(form.get("name") ?? "").trim(),
      categoryId: String(form.get("categoryId") ?? ""),
      localityId: String(form.get("localityId") ?? ""),
      address: String(form.get("address") ?? "").trim(),
      lat: num(form.get("lat")),
      lng: num(form.get("lng")),
      phone: str(form.get("phone")),
      whatsapp: str(form.get("whatsapp")),
      hours: str(form.get("hours")),
      weeklyHours: parseHoursField(form.get("weeklyHours")) ?? empty,
      description: str(form.get("description")),
      verified: form.get("verified") === "on",
      isFeatured: form.get("isFeatured") === "on",
    };

    const res = await fetch(isEdit ? `/api/v1/admin/shops/${shop!.id}` : "/api/v1/admin/shops", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const body = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok) {
      setFieldErrors(body?.error?.details?.fieldErrors ?? {});
      setError(body?.error?.message ?? `Failed (${res.status})`);
      return;
    }

    if (isEdit) {
      setDirty(false);
      setSaved(true);
      router.refresh();
    } else {
      router.push(`/admin/shops/${body?.data?.id}/edit?created=1`);
      router.refresh();
    }
  }

  const err = (k: keyof ShopValues) =>
    fieldErrors[k]?.[0] ? <p className="mt-1 text-xs text-red-600">{fieldErrors[k]![0]}</p> : null;
  const inputCls = (k: keyof ShopValues) => cx(input, fieldErrors[k] && "border-red-400 focus:border-red-500 focus:ring-red-500/20");
  const hasPoint = lat.trim() !== "" && lng.trim() !== "" && !isNaN(Number(lat)) && !isNaN(Number(lng));

  return (
    <form
      onSubmit={onSubmit}
      onChange={() => {
        setDirty(true);
        setSaved(false);
      }}
      className="space-y-5"
    >
      {error && <Alert>{error}</Alert>}

      <Card title="Basics" description="What customers see first.">
        <div className="space-y-4">
          <div>
            <label className={label} htmlFor="name">Shop name *</label>
            <input id="name" name="name" className={inputCls("name")} defaultValue={shop?.name} required />
            {err("name")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="categoryId">Category *</label>
              <select id="categoryId" name="categoryId" className={inputCls("categoryId")} required defaultValue={shop?.categoryId ?? ""}>
                <option value="" disabled>Select a category…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {err("categoryId")}
            </div>
            <div>
              <label className={label} htmlFor="localityId">Locality *</label>
              <select id="localityId" name="localityId" className={inputCls("localityId")} required defaultValue={shop?.localityId ?? ""}>
                <option value="" disabled>Select a locality…</option>
                {localities.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              {err("localityId")}
            </div>
          </div>
          <div>
            <label className={label} htmlFor="description">Description</label>
            <textarea id="description" name="description" rows={4} className={inputCls("description")} defaultValue={shop?.description ?? ""} placeholder="What does the shop sell? Anything special?" />
            {err("description")}
          </div>
        </div>
      </Card>

      <Card title="Opening hours" description="Customers see whether the shop is open now.">
        <div className="space-y-4">
          <WeeklyHoursEditor
            initial={shop?.weeklyHours ?? null}
            onChange={() => {
              setDirty(true);
              setSaved(false);
            }}
          />
          {err("weeklyHours")}
          <div>
            <label className={label} htmlFor="hours">Timing note</label>
            <input id="hours" name="hours" className={inputCls("hours")} defaultValue={shop?.hours ?? ""} placeholder="e.g. Lunch break 2–3 PM, closed on public holidays" />
            {err("hours")}
          </div>
        </div>
      </Card>

      <Card title="Contact">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="phone">Phone</label>
            <input id="phone" name="phone" type="tel" className={inputCls("phone")} defaultValue={shop?.phone ?? ""} placeholder="98765 43210" />
            {err("phone")}
          </div>
          <div>
            <label className={label} htmlFor="whatsapp">WhatsApp</label>
            <input id="whatsapp" name="whatsapp" type="tel" className={inputCls("whatsapp")} defaultValue={shop?.whatsapp ?? ""} placeholder="Same as phone if blank" />
            {err("whatsapp")}
          </div>
        </div>
      </Card>

      <Card title="Location">
        <div className="space-y-4">
          <div>
            <label className={label} htmlFor="address">Address *</label>
            <input id="address" name="address" className={inputCls("address")} defaultValue={shop?.address} required placeholder="Shop no., street, landmark" />
            {err("address")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="lat">Latitude</label>
              <input id="lat" name="lat" type="number" step="any" className={inputCls("lat")} value={lat} onChange={(e) => setLat(e.target.value)} placeholder="28.6139" />
              {err("lat")}
            </div>
            <div>
              <label className={label} htmlFor="lng">Longitude</label>
              <input id="lng" name="lng" type="number" step="any" className={inputCls("lng")} value={lng} onChange={(e) => setLng(e.target.value)} placeholder="77.2090" />
              {err("lng")}
            </div>
          </div>
          <p className={hint}>
            Tip: in Google Maps, right-click the shop and click the coordinates to copy them.
            {hasPoint && (
              <>
                {" "}
                <a
                  href={`https://www.google.com/maps?q=${lat},${lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                >
                  Check on map <ExternalLinkIcon className="h-3 w-3" />
                </a>
              </>
            )}
          </p>
        </div>
      </Card>

      <Card title="Visibility" description="Badges shown on the public site.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle name="verified" defaultChecked={shop?.verified} title="Verified" text="You've confirmed this shop is real." />
          <Toggle name="isFeatured" defaultChecked={shop?.isFeatured} title="Featured" text="Highlighted on the home page." />
        </div>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:shadow-sm">
        {saved && !dirty && (
          <span className="mr-auto flex items-center gap-1.5 text-sm text-emerald-700">
            <CheckIcon className="h-4 w-4" /> Saved
          </span>
        )}
        {dirty && <span className="mr-auto text-sm text-slate-500">Unsaved changes</span>}
        <button type="button" onClick={() => router.push("/admin/shops")} className={btn.secondary}>
          {isEdit ? "Back" : "Cancel"}
        </button>
        <button type="submit" disabled={saving || (isEdit && !dirty)} className={btn.primary}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Create shop"}
        </button>
      </div>
    </form>
  );
}

function Toggle({ name, defaultChecked, title, text }: { name: string; defaultChecked?: boolean; title: string; text: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 transition hover:bg-slate-50 has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50/50">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 accent-indigo-600" />
      <span>
        <span className="block text-sm font-medium text-slate-900">{title}</span>
        <span className="block text-xs text-slate-500">{text}</span>
      </span>
    </label>
  );
}
