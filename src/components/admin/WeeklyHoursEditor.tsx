"use client";

import { useState } from "react";
import { DAYS, DAY_LABELS, weeklyHoursSchema, type Day, type WeeklyHours } from "@/lib/open-status";
import { btn, cx, hint } from "./ui";
import { PlusIcon, XIcon } from "./icons";

const DEFAULT_SLOT: [string, string] = ["09:00", "21:00"];
const BLANK: WeeklyHours = Object.fromEntries(
  DAYS.map((d) => [d, d === "sun" ? [] : [DEFAULT_SLOT]]),
) as WeeklyHours;

/**
 * Weekly schedule editor for the admin shop form. Writes the schedule as JSON to a
 * hidden `weeklyHours` input ("" = no schedule) and calls `onChange` so the form
 * knows it's dirty. Validated with the same Zod schema the API uses.
 */
export default function WeeklyHoursEditor({
  initial,
  onChange,
}: {
  initial: WeeklyHours | null;
  onChange: () => void;
}) {
  const [enabled, setEnabled] = useState(initial != null);
  const [hours, setHours] = useState<WeeklyHours>(initial ?? BLANK);

  const update = (next: WeeklyHours) => {
    setHours(next);
    onChange();
  };
  const setDay = (d: Day, slots: [string, string][]) => update({ ...hours, [d]: slots });
  const setTime = (d: Day, i: number, j: 0 | 1, v: string) =>
    setDay(
      d,
      hours[d].map((s, k) => (k === i ? ((j === 0 ? [v, s[1]] : [s[0], v]) as [string, string]) : s)),
    );

  const check = weeklyHoursSchema.safeParse(hours);
  const problem = enabled && !check.success ? check.error.issues[0]?.message : null;

  return (
    <div className="space-y-3">
      <input type="hidden" name="weeklyHours" value={enabled ? JSON.stringify(hours) : ""} />
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setEnabled(e.target.checked);
            onChange();
          }}
          className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
        />
        Set weekly opening hours
      </label>
      <p className={hint}>
        Used to show customers &quot;Likely open&quot; or &quot;Likely closed&quot; when the owner hasn&apos;t marked
        the shop open or closed today.
      </p>

      {enabled && (
        <>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {DAYS.map((d) => {
              const open = hours[d].length > 0;
              return (
                <div key={d} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                  <label className="flex w-32 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={open}
                      onChange={(e) => setDay(d, e.target.checked ? [DEFAULT_SLOT] : [])}
                      className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                    />
                    <span className={open ? "font-medium text-slate-900" : "text-slate-500"}>{DAY_LABELS[d]}</span>
                  </label>
                  {!open && <span className="text-sm text-slate-400">Closed</span>}
                  {hours[d].map(([a, b], i) => (
                    <span key={i} className="flex items-center gap-1.5 text-sm">
                      {i > 0 && <span className="text-xs text-slate-400">and</span>}
                      <TimeInput value={a} onChange={(v) => setTime(d, i, 0, v)} label={`${DAY_LABELS[d]} opens`} />
                      <span className="text-slate-400">–</span>
                      <TimeInput value={b} onChange={(v) => setTime(d, i, 1, v)} label={`${DAY_LABELS[d]} closes`} />
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => setDay(d, hours[d].slice(0, 1))}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Remove second slot"
                        >
                          <XIcon className="h-4 w-4" />
                        </button>
                      )}
                    </span>
                  ))}
                  {hours[d].length === 1 && (
                    <button
                      type="button"
                      onClick={() => setDay(d, [[hours[d][0]![0], "13:00"], ["16:00", hours[d][0]![1]]])}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                    >
                      <PlusIcon className="h-3 w-3" /> Add break
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => update(Object.fromEntries(DAYS.map((d) => [d, hours.mon])) as WeeklyHours)}
              className={cx(btn.secondary, btn.sm)}
            >
              Copy Monday to every day
            </button>
            <button
              type="button"
              onClick={() =>
                update(Object.fromEntries(DAYS.map((d) => [d, [["00:00", "24:00"]]])) as WeeklyHours)
              }
              className={cx(btn.ghost, btn.sm)}
            >
              Open 24 hours
            </button>
          </div>
          {problem && <p className="text-sm text-red-600">{problem}</p>}
        </>
      )}
    </div>
  );
}

function TimeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  // <input type="time"> can't show 24:00; show 23:59 and store "24:00" for "until midnight".
  return (
    <input
      type="time"
      aria-label={label}
      value={value === "24:00" ? "23:59" : value}
      onChange={(e) => onChange(e.target.value === "23:59" ? "24:00" : e.target.value)}
      required
      className="rounded-md border border-slate-300 px-2 py-1 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    />
  );
}
