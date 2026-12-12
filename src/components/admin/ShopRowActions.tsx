"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { btn, cx } from "./ui";
import { EyeOffIcon, PencilIcon } from "./icons";

// Edit + hide/show for a shop row. "Hide" is a soft delete: it marks the shop
// inactive (hidden publicly) rather than removing it.
export default function ShopRowActions({ id, name, isActive }: { id: string; name: string; isActive: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (isActive && !window.confirm(`Hide "${name}"? It will disappear from the public site until you show it again.`)) return;
    setBusy(true);
    const res = isActive
      ? await fetch(`/api/v1/admin/shops/${id}`, { method: "DELETE" })
      : await fetch(`/api/v1/admin/shops/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: true }),
        });
    if (!res.ok) {
      const b = await res.json().catch(() => null);
      window.alert(b?.error?.message ?? `Action failed (${res.status})`);
    } else {
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-none items-center gap-1">
      <Link href={`/admin/shops/${id}/edit`} className={cx(btn.ghost, btn.sm)} title="Edit">
        <PencilIcon className="h-4 w-4" />
        <span className="hidden md:inline">Edit</span>
      </Link>
      <button
        onClick={toggle}
        disabled={busy}
        className={cx(isActive ? btn.ghostDanger : btn.ghost, btn.sm, !isActive && "text-emerald-700 hover:bg-emerald-50")}
        title={isActive ? "Hide from public site" : "Show on public site"}
      >
        <EyeOffIcon className="h-4 w-4" />
        <span className="hidden md:inline">{busy ? "…" : isActive ? "Hide" : "Show"}</span>
      </button>
    </div>
  );
}
