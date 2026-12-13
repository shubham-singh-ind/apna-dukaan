"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Badge, STATUS_META, btn, cx, input, label } from "./ui";
import { CheckIcon, XIcon } from "./icons";

type Owner = { id: string; name: string; username: string };

interface Props {
  shopId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectedReason: string | null;
  /** Owner accounts that manage this shop now (not needed in compact mode). */
  shopOwners?: Owner[];
  /** Active owner accounts that can be added. */
  owners?: Owner[];
  /** Compact mode for the approvals list: only approve/reject. */
  compact?: boolean;
}

const QUICK_REASONS = ["Photos are unclear", "Address is incomplete", "Duplicate of an existing shop", "Wrong category"];

// Owner assignment + approval controls for one shop (PUT /api/v1/admin/shops/{id}).
// Rendered bare (the caller wraps it in a Card) so it fits both the edit sidebar
// and the approvals list.
export default function ShopOwnerPanel({ shopId, status, rejectedReason, shopOwners = [], owners = [], compact }: Props) {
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
        <OwnersEditor
          shopId={shopId}
          current={shopOwners}
          available={owners.filter((o) => !shopOwners.some((s) => s.id === o.id))}
          busy={busy}
          onSave={(ids) => save({ ownerIds: ids })}
        />
      )}
    </div>
  );
}

/** The shop's owner accounts as a list with Remove, plus a picker to add another. Each change saves at once. */
function OwnersEditor({
  shopId,
  current,
  available,
  busy,
  onSave,
}: {
  shopId: string;
  current: Owner[];
  available: Owner[];
  busy: boolean;
  onSave: (ownerIds: string[]) => Promise<boolean>;
}) {
  const ids = current.map((o) => o.id);
  return (
    <div className="space-y-2 border-t border-slate-100 pt-4">
      <p className={label}>Owner accounts</p>
      {current.length === 0 ? (
        <p className="text-sm text-slate-500">No owner yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {current.map((o) => (
            <li key={o.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-slate-900">{o.name}</span>{" "}
                <span className="text-slate-500">@{o.username}</span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm(`Remove ${o.name} from this shop? They won't see it in the app any more.`)) {
                    onSave(ids.filter((id) => id !== o.id));
                  }
                }}
                className={cx(btn.ghostDanger, btn.sm)}
                aria-label={`Remove ${o.name}`}
              >
                <XIcon className="h-3.5 w-3.5" /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {available.length > 0 && (
        <select
          id={`add-owner-${shopId}`}
          aria-label="Add an owner"
          value=""
          disabled={busy}
          onChange={(e) => e.target.value && onSave([...ids, e.target.value])}
          className={input}
        >
          <option value="">+ Add an owner…</option>
          {available.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} (@{o.username})
            </option>
          ))}
        </select>
      )}
      <p className="text-xs text-slate-500">Every owner can manage this shop from the Apna Dukaan app.</p>
    </div>
  );
}
