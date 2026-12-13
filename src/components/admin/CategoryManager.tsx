"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import CatalogManager from "./CatalogManager";
import { Alert, btn, cx } from "./ui";
import { UploadIcon, XIcon } from "./icons";
import { CategoryIcon } from "@/components/icons";
import { resizeIcon, type CompressedImage } from "@/lib/compress-image";
import { slugify } from "@/lib/slug";

type Category = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  iconUrl: string | null;
  keywords: string;
  shops: number;
};

const ACCEPT = "image/png,image/webp,image/jpeg";

/** Upload an icon already resized by `resizeIcon` (256 px PNG). Throws with the server's message. */
async function uploadIcon(categoryId: string, icon: CompressedImage) {
  const body = new FormData();
  body.append("file", icon.blob, icon.name);
  const res = await fetch(`/api/v1/admin/categories/${categoryId}/icon`, { method: "POST", body });
  if (!res.ok) {
    const b = await res.json().catch(() => null);
    throw new Error(b?.error?.message ?? `Upload failed (${res.status})`);
  }
}

export default function CategoryManager({ categories }: { categories: Category[] }) {
  return (
    <CatalogManager
      endpoint="/api/v1/admin/categories"
      noun="category"
      items={categories}
      fields={[
        { key: "name", placeholder: "Category name" },
        { key: "slug", placeholder: "slug", editOnly: true, className: "w-40" },
        {
          key: "keywords",
          placeholder: "Search words",
          editOnly: true,
          multiline: true,
          help: "Other words people type for this kind of shop, separated by commas. Hindi script works too, e.g. dawai, दवाई, chemist. Small typos are forgiven.",
        },
      ]}
      title={(c) => String(c.name)}
      subtitle={(c) => {
        const words = String(c.keywords ?? "").split(",").map((w) => w.trim()).filter(Boolean);
        if (words.length === 0) return `/${c.slug} · no search words yet`;
        const shown = words.slice(0, 6).join(", ");
        return `/${c.slug} · ${shown}${words.length > 6 ? ` +${words.length - 6} more` : ""}`;
      }}
      lead={(c, setError) => (
        <IconCell
          key={`${c.id}:${c.iconUrl ?? ""}`}
          category={c as unknown as Category}
          setError={setError}
        />
      )}
    >
      <BulkIcons categories={categories} />
    </CatalogManager>
  );
}

/** The icon at the start of a row: click to upload or change it; ✕ goes back to the built-in icon. */
function IconCell({ category, setError }: { category: Category; setError: (m: string | null) => void }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File) {
    setError(null);
    setBusy(true);
    try {
      const icon = await resizeIcon(file);
      setPreview(URL.createObjectURL(icon.blob));
      await uploadIcon(category.id, icon);
      router.refresh();
    } catch (e) {
      setPreview(null);
      setError(`${category.name}: ${e instanceof Error ? e.message : "upload failed"}`);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Remove the icon of “${category.name}”? It will use the built-in icon again.`)) return;
    setError(null);
    setBusy(true);
    const res = await fetch(`/api/v1/admin/categories/${category.id}/icon`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) return setError(`${category.name}: could not remove the icon (${res.status})`);
    router.refresh();
  }

  const src = preview ?? category.iconUrl;
  return (
    <div className="relative flex-none">
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        title={category.iconUrl ? "Change icon" : "Upload icon"}
        aria-label={`${category.iconUrl ? "Change" : "Upload"} icon for ${category.name}`}
        className={cx(
          "flex h-11 w-11 items-center justify-center rounded-xl ring-1 transition",
          src ? "bg-white ring-slate-200 hover:ring-indigo-400" : "bg-indigo-50 text-indigo-600 ring-transparent hover:ring-indigo-300",
          busy && "animate-pulse",
        )}
      >
        <CategoryIcon slug={category.slug} iconUrl={src} className="h-5 w-5" imageClassName="h-9 w-9" />
      </button>
      {category.iconUrl && !busy && (
        <button
          type="button"
          onClick={remove}
          title="Remove icon"
          aria-label={`Remove icon for ${category.name}`}
          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-slate-500 shadow ring-1 ring-slate-200 hover:text-red-600"
        >
          <XIcon className="h-3 w-3" />
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) pick(f);
        }}
      />
    </div>
  );
}

type BulkResult = { file: string; category?: string; error?: string };

/** Pick many PNGs at once; each file name is matched to a category slug or name (e.g. "medical-store.png"). */
function BulkIcons({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<BulkResult[] | null>(null);

  function match(fileName: string) {
    const key = slugify(fileName.replace(/\.[^.]+$/, ""));
    return categories.find((c) => c.slug === key || slugify(c.name) === key);
  }

  async function run(files: File[]) {
    setBusy(true);
    setResults(null);
    const out: BulkResult[] = [];
    for (const [i, file] of files.entries()) {
      setProgress(`Uploading ${i + 1} of ${files.length}…`);
      const c = match(file.name);
      if (!c) {
        out.push({ file: file.name, error: "no category with this name" });
        continue;
      }
      try {
        await uploadIcon(c.id, await resizeIcon(file));
        out.push({ file: file.name, category: c.name });
      } catch (e) {
        out.push({ file: file.name, category: c.name, error: e instanceof Error ? e.message : "upload failed" });
      }
    }
    setBusy(false);
    setProgress("");
    setResults(out);
    router.refresh();
  }

  const done = results?.filter((r) => !r.error) ?? [];
  const failed = results?.filter((r) => r.error) ?? [];
  return (
    <div className="space-y-2 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={cx(btn.secondary, btn.sm)}>
          <UploadIcon className="h-4 w-4" /> Upload icons in bulk
        </button>
        <span className="text-slate-500">
          {progress ||
            "Name each PNG after its category, e.g. grocery.png. Icons are resized to 256 px; transparency is kept. Or click a row's icon to set one."}
        </span>
      </div>
      {results && (
        <div className="space-y-2">
          {done.length > 0 && (
            <Alert tone="green">
              {done.length} icon{done.length === 1 ? "" : "s"} set: {done.map((r) => r.category).join(", ")}
            </Alert>
          )}
          {failed.length > 0 && (
            <Alert tone="amber">
              <p className="font-medium">Not uploaded:</p>
              <ul className="mt-1 list-disc pl-5">
                {failed.map((r) => (
                  <li key={r.file}>
                    {r.file}: {r.error}
                  </li>
                ))}
              </ul>
            </Alert>
          )}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) run(files);
        }}
      />
    </div>
  );
}
