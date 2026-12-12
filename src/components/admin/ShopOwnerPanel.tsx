"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  shopId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectedReason: string | null;
  ownerId: string | null;
  owners: { id: string; name: string; username: string }[];
  /** Compact mode for the approvals list: only approve/reject. */
  compact?: boolean;
}

const STATUS_STYLE = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
} as const;

// Owner assignment + approval controls for one shop (PUT /api/v1/admin/shops/{id}).
export default function ShopOwnerPanel({ shopId, status, rejectedReason, ownerId, owners, compact }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  async function save(body: object) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/admin/shops/${shopId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => null);
      setError(b?.error?.message ?? `Failed (${res.status})`);
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-3 rounded border p-4"}>
      {!compact && <h2 className="font-semibold">Owner app</h2>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      {!compact && (
        <label className="flex items-center gap-2 text-sm">
          <span className="w-28 text-gray-500">Owner</span>
          <select
            defaultValue={ownerId ?? ""}
            disabled={busy}
            onChange={(e) => save({ ownerId: e.target.value || null })}
            className="rounded border px-2 py-1"
          >
            <option value="">— none —</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} (@{o.username})
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {!compact && <span className="w-28 text-gray-500">Approval</span>}
        <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_STYLE[status]}`}>{status}</span>
        {status !== "APPROVED" && (
          <button
            disabled={busy}
            onClick={() => save({ status: "APPROVED" })}
            className="rounded bg-green-600 px-3 py-1 text-white disabled:opacity-50"
          >
            Approve
          </button>
        )}
        {status !== "REJECTED" && !rejecting && (
          <button disabled={busy} onClick={() => setRejecting(true)} className="text-red-600 hover:underline">
            Reject…
          </button>
        )}
      </div>

      {status === "REJECTED" && rejectedReason && (
        <p className="text-sm text-gray-500">Reason shown to owner: “{rejectedReason}”</p>
      )}

      {rejecting && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reason.trim()) return;
            if (await save({ status: "REJECTED", rejectedReason: reason.trim() })) {
              setRejecting(false);
              setReason("");
            }
          }}
        >
          <input
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (the owner sees this)"
            className="min-w-64 flex-1 rounded border px-2 py-1 text-sm"
          />
          <button disabled={busy || !reason.trim()} className="rounded bg-red-600 px-3 py-1 text-sm text-white disabled:opacity-50">
            Reject
          </button>
          <button type="button" onClick={() => setRejecting(false)} className="text-sm text-gray-500 hover:underline">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
