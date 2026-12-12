"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Card, cx } from "./ui";
import { ImageIcon, StarIcon, TrashIcon, UploadIcon } from "./icons";

interface Photo {
  id: string;
  url: string;
}

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

// A shop's photos: drag-and-drop or pick several files to upload, delete, and
// "Make cover" (moves a photo first via PUT /api/v1/admin/photos/order).
// Only rendered on the edit page, where the shop already has an id.
export default function PhotoManager({ shopId, photos }: { shopId: string; photos: Photo[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function upload(files: File[]) {
    const valid = files.filter((f) => ACCEPT.includes(f.type));
    if (valid.length < files.length) setError("Only JPEG, PNG or WebP images can be uploaded.");
    else setError(null);
    if (valid.length === 0) return;

    const failures: string[] = [];
    for (let i = 0; i < valid.length; i++) {
      setBusy(valid.length > 1 ? `Uploading ${i + 1} of ${valid.length}…` : "Uploading…");
      const body = new FormData();
      body.append("shopId", shopId);
      body.append("file", valid[i]!);
      const res = await fetch("/api/v1/admin/photos", { method: "POST", body });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        failures.push(`${valid[i]!.name}: ${b?.error?.message ?? `failed (${res.status})`}`);
      }
    }
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
    if (failures.length) setError(failures.join(" · "));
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
          <span className="mt-0.5 text-xs text-slate-500">JPEG, PNG or WebP · up to 4 MB each</span>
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
