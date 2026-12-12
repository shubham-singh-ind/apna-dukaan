"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Badge, STATUS_META, btn, cx, input, label } from "./ui";
import { CheckIcon, XIcon } from "./icons";

interface Props {
  shopId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectedReason: string | null;
  ownerId: string | null;
  owners: { id: string; name: string; username: string }[];
  /** Compact mode for the approvals list: only approve/reject. */
  compact?: boolean;
}

const QUICK_REASONS = ["Photos are unclear", "Address is incomplete", "Duplicate of an existing shop", "Wrong category"];

// Owner assignment + approval controls for one shop (PUT /api/v1/admin/shops/{id}).
// Rendered bare (the caller wraps it in a Card) so it fits both the edit sidebar
// and the approvals list.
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

  async function reject(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    if (await save({ status: "REJECTED", rejectedReason: reason.trim() })) {
      setRejecting(false);
      setReason("");
    }
  }

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}

      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-slate-500">Status</span>
          <Badge tone={STATUS_META[status].tone}>{STATUS_META[status].label}</Badge>
        </div>
      )}

      {status === "REJECTED" && rejectedReason && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          <span className="font-medium">Reason shown to owner:</span> {rejectedReason}
        </p>
      )}

      {!rejecting && (
        <div className={cx("flex flex-wrap gap-2", !compact && "[&>*]:flex-1")}>
          {status !== "APPROVED" && (
            <button type="button" disabled={busy} onClick={() => save({ status: "APPROVED" })} className={btn.success}>
              <CheckIcon className="h-4 w-4" /> {busy ? "Saving…" : "Approve"}
            </button>
          )}
          {status !== "REJECTED" && (
            <button type="button" disabled={busy} onClick={() => setRejecting(true)} className={cx(btn.secondary, "text-red-700")}>
              <XIcon className="h-4 w-4" /> Reject
            </button>
          )}
        </div>
      )}

      {rejecting && (
        <form onSubmit={reject} className="space-y-2 rounded-lg border border-red-200 bg-red-50/50 p-3">
          <label className={label} htmlFor={`reason-${shopId}`}>Why? The owner sees this in the app.</label>
          <textarea
            id={`reason-${shopId}`}
            autoFocus
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Please add a clear photo of the shop front."
            className={input}
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-600 hover:border-red-300 hover:text-red-700"
              >
                {r}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <button disabled={busy || !reason.trim()} className={cx(btn.danger, btn.sm)}>
              {busy ? "Rejecting…" : "Reject shop"}
            </button>
            <button type="button" onClick={() => setRejecting(false)} className={cx(btn.ghost, btn.sm)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {!compact && (
        <div className="border-t border-slate-100 pt-4">
          <label className={label} htmlFor={`owner-${shopId}`}>Owner account</label>
          <select
            id={`owner-${shopId}`}
            defaultValue={ownerId ?? ""}
            disabled={busy}
            onChange={(e) => save({ ownerId: e.target.value || null })}
            className={input}
          >
            <option value="">No owner</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} (@{o.username})
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">The owner can manage this shop from the Apna Dukaan app.</p>
        </div>
      )}
    </div>
  );
}
