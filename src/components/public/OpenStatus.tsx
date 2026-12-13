// Open / closed display for the public shop page. Server components, no client JS.
// Status rules live in src/lib/open-status.ts.

import {
  DAYS,
  DAY_LABELS,
  TIME_ZONE,
  formatDay,
  indiaClock,
  type OpenStatus,
  type WeeklyHours,
} from "@/lib/open-status";
import { ClockIcon } from "@/components/icons";

const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" }); // "9:14 AM"

/** Pill under the shop name: "Open now · Closes at 9:00 PM", with where it comes from. */
export function OpenStatusBadge({ status }: { status: OpenStatus }) {
  const tone = status.confirmed
    ? status.isOpen
      ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
      : "bg-red-50 text-red-700 ring-red-600/20"
    : status.isOpen
      ? "bg-emerald-50/60 text-emerald-800 ring-emerald-600/15"
      : "bg-slate-100 text-slate-700 ring-slate-500/15";
  const dot = status.isOpen ? "bg-emerald-500" : status.confirmed ? "bg-red-500" : "bg-slate-400";

  return (
    <div className="space-y-1">
      <p className={`inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-full px-3 py-1 text-sm ring-1 ring-inset ${tone}`}>
        <span className="relative flex h-2.5 w-2.5">
          {status.confirmed && status.isOpen && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
          )}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dot}`} />
        </span>
        <span className="font-semibold">{status.label}</span>
        {status.detail && <span className="opacity-80">· {status.detail}</span>}
      </p>
      <p className="text-xs text-slate-500">
        {status.confirmed && status.setAt
          ? `Updated by the shop today at ${timeFmt.format(new Date(status.setAt))}`
          : "Based on the shop's usual hours. Call to confirm."}
      </p>
    </div>
  );
}

/** Weekly opening hours, today highlighted, plus the owner's free-text note. */
export function WeeklyHoursCard({ hours, note }: { hours: WeeklyHours; note: string | null }) {
  const today = indiaClock(new Date()).dayIndex;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
        <ClockIcon className="h-5 w-5 text-indigo-600" />
        Opening hours
      </h2>
      <dl className="divide-y divide-slate-100 text-sm">
        {DAYS.map((d, i) => {
          const isToday = i === today;
          const closed = hours[d].length === 0;
          return (
            <div
              key={d}
              className={`flex justify-between gap-4 py-2 ${isToday ? "-mx-2 rounded-lg bg-indigo-50 px-2 font-semibold text-indigo-900" : ""}`}
            >
              <dt>
                {DAY_LABELS[d]}
                {isToday && <span className="ml-2 text-xs font-medium text-indigo-600">Today</span>}
              </dt>
              <dd className={`text-right ${closed ? "text-slate-400" : isToday ? "" : "text-slate-700"}`}>
                {/* one slot per line so a lunch break doesn't wrap mid-range */}
                {formatDay(hours[d])
                  .split(", ")
                  .map((slot) => (
                    <span key={slot} className="block whitespace-nowrap">
                      {slot}
                    </span>
                  ))}
              </dd>
            </div>
          );
        })}
      </dl>
      {note && <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">{note}</p>}
    </section>
  );
}
