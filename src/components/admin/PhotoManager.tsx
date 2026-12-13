"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { compressImage, formatBytes, MAX_SIDE } from "@/lib/compress-image";
import { Alert, Card, cx } from "./ui";
import { ImageIcon, StarIcon, TrashIcon, UploadIcon, XIcon } from "./icons";

interface Photo {
  id: string;
  url: string;
}

/** A picked photo, already compressed: the preview shows exactly what is uploaded. */
interface Pending {
  key: number;
  name: string;
  blob: Blob;
  previewUrl: string;
  status: "waiting" | "uploading" | "done" | "failed";
  error?: string;
}

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
let nextKey = 0;

// A shop's photos: drag-and-drop or pick several files, which are made smaller in the browser
// (lib/compress-image.ts), previewed and uploaded one by one; delete; "Make cover" (moves a photo first
// via PUT /api/v1/admin/photos/order). Only rendered on the edit page, where the shop already has an id.
export default function PhotoManager({ shopId, photos }: { shopId: string; photos: Photo[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);

  // Uploaded photos come back in `photos` after router.refresh(); then their previews can go.
  useEffect(() => {
    setPending((list) => {
      list.filter((p) => p.status === "done").forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return list.filter((p) => p.status !== "done");
    });
  }, [photos]);

  const update = (key: number, patch: Partial<Pending>) =>
    setPending((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  function discard(key: number) {
    setPending((list) => {
      list.filter((p) => p.key === key).forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return list.filter((p) => p.key !== key);
    });
  }

  async function upload(files: File[]) {
    const valid = files.filter((f) => ACCEPT.includes(f.type));
    const problems: string[] = valid.length < files.length ? ["Only JPEG, PNG or WebP images can be uploaded."] : [];
    setError(null);
    setSaved(null);
    if (valid.length === 0) {
      setError(problems.join(" "));
      return;
    }

    // 1) Make every photo smaller; each preview appears as soon as it's ready.
    setBusy(valid.length > 1 ? `Making ${valid.length} photos smaller…` : "Making the photo smaller…");
    const ready: Pending[] = [];
    let before = 0;
    let after = 0;
    for (const file of valid) {
      try {
        // Always the re-encoded copy, even if a tiny original was smaller: it carries no EXIF/GPS data.
        const c = await compressImage(file);
        before += file.size;
        after += c.blob.size;
        const item: Pending = { key: nextKey++, name: c.name, blob: c.blob, previewUrl: URL.createObjectURL(c.blob), status: "waiting" };
        ready.push(item);
        setPending((list) => [...list, item]);
      } catch {
        problems.push(`${file.name}: couldn't read this image.`);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
    if (after > 0 && after < before) setSaved(`Made smaller for faster upload: ${formatBytes(before)} → ${formatBytes(after)}`);

    // 2) Upload one at a time (gentle on slow connections).
    for (let i = 0; i < ready.length; i++) {
      const item = ready[i]!;
      setBusy(ready.length > 1 ? `Uploading ${i + 1} of ${ready.length}…` : "Uploading…");
      update(item.key, { status: "uploading" });
      const body = new FormData();
      body.append("shopId", shopId);
      body.append("file", item.blob, item.name);
      const res = await fetch("/api/v1/admin/photos", { method: "POST", body }).catch(() => null);
      if (res?.ok) {
        update(item.key, { status: "done" });
      } else {
        const b = await res?.json().catch(() => null);
        const message = b?.error?.message ?? (res ? `failed (${res.status})` : "network error");
        update(item.key, { status: "failed", error: message });
        problems.push(`${item.name}: ${message}`);
      }
    }
    setBusy(null);
    if (problems.length) setError(problems.join(" · "));
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this photo? This can't be undone.")) return;
    setBusy("Deleting…");
    const res = await fetch(`/api/v1/admin/photos/${id}`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) {
      const b = await res.json().catch(() => null);
      setError(b?.error?.message ?? `Delete failed (${res.status})`);
      return;
    }
    router.refresh();
  }

  async function makeCover(id: string) {
    setBusy("Saving…");
    const ids = [id, ...photos.map((p) => p.id).filter((x) => x !== id)];
    const res = await fetch("/api/v1/admin/photos/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId, ids }),
    });
    setBusy(null);
    if (!res.ok) {
      const b = await res.json().catch(() => null);
      setError(b?.error?.message ?? `Failed (${res.status})`);
      return;
    }
    router.refresh();
  }

  return (
    <Card title="Photos" description={photos.length ? `${photos.length} photo${photos.length === 1 ? "" : "s"} · the first is the cover` : "Shops with photos get far more attention."}>
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        {photos.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p, i) => (
              <li key={p.id} className="group relative aspect-square overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="h-full w-full object-cover" />
                {i === 0 && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-xs font-medium text-white">
                    <StarIcon className="h-3 w-3" /> Cover
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-slate-900/70 to-transparent p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  {i !== 0 && (
                    <button
                      type="button"
                      onClick={() => makeCover(p.id)}
                      disabled={!!busy}
                      className="rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-white disabled:opacity-50"
                    >
                      Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    disabled={!!busy}
                    className="rounded-md bg-white/90 p-1 text-red-600 hover:bg-white disabled:opacity-50"
                    title="Delete photo"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {pending.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Photos being uploaded">
            {pending.map((p) => (
              <li key={p.key} className="relative aspect-square overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
                {/* The compressed copy: exactly what is uploaded. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
                <div
                  className={cx(
                    "absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-xs font-medium text-white",
                    p.status === "failed" ? "bg-red-900/70" : p.status === "done" ? "bg-slate-900/20" : "bg-slate-900/45",
                  )}
                >
                  {p.status === "uploading" && <UploadIcon className="h-5 w-5 animate-pulse" />}
                  {p.status === "waiting" && <span>Waiting…</span>}
                  {p.status === "failed" && <span className="line-clamp-3">{p.error}</span>}
                </div>
                <span className="absolute bottom-2 left-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-xs font-medium text-white">
                  {formatBytes(p.blob.size)}
                </span>
                {p.status === "failed" && (
                  <button
                    type="button"
                    onClick={() => discard(p.key)}
                    className="absolute right-2 top-2 rounded-md bg-white/90 p-1 text-slate-700 hover:bg-white"
                    title="Remove"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {saved && <Alert tone="green">{saved}</Alert>}

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!busy) upload(Array.from(e.dataTransfer.files));
          }}
          className={cx(
            "flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition",
            dragOver ? "border-indigo-400 bg-indigo-50" : "border-slate-300 hover:border-indigo-300 hover:bg-slate-50",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            {busy ? <ImageIcon className="h-5 w-5 animate-pulse" /> : <UploadIcon className="h-5 w-5" />}
          </span>
          <span className="text-sm font-medium text-slate-700">{busy ?? "Drop photos here or click to choose"}</span>
          <span className="mt-0.5 text-xs text-slate-500">
            JPEG, PNG or WebP · made smaller ({MAX_SIDE} px, JPEG) before upload
          </span>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={ACCEPT.join(",")}
            onChange={(e) => upload(Array.from(e.target.files ?? []))}
            disabled={!!busy}
            className="sr-only"
          />
        </label>
      </div>
    </Card>
  );
}
