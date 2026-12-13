// Open / closed status for a shop. Pure code (no Prisma, no server-only imports),
// so the public site, the APIs and the admin form all share it.
//
// Rules (decided with the owner of the project, 2026-12-13):
// 1. The owner's manual "Open now" / "Closed now" wins, but only on the same
//    India-time day it was set. It resets at midnight, so a forgotten status
//    never shows overnight.
// 2. Otherwise the weekly schedule gives a *suggestion*: "Likely open" /
//    "Likely closed", worded so customers know it isn't confirmed.
// 3. No manual status today and no schedule → no status (null).
//
// All times are India time (Asia/Kolkata). The site is hyperlocal to India.

import { z } from "zod";

export const TIME_ZONE = "Asia/Kolkata";
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export const DAY_LABELS: Record<Day, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

/** "HH:MM" 00:00–23:59, or "24:00" as an end time (open until midnight). */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Use HH:MM, e.g. 09:30");
/** One opening slot [open, close]; close must be after open (no overnight slots). */
const slot = z
  .tuple([time, time])
  .refine(([a, b]) => toMinutes(a) < toMinutes(b) && a !== "24:00", "Closing time must be after opening time");

/** 0–2 slots a day (2 = with a break). An empty list means closed that day. */
const daySlots = z
  .array(slot)
  .max(2, "At most two time slots a day")
  .refine(
    (slots) => slots.length < 2 || toMinutes(slots[0]![1]) <= toMinutes(slots[1]![0]),
    "The second slot must start after the first one ends",
  );

export const weeklyHoursSchema = z.object(
  Object.fromEntries(DAYS.map((d) => [d, daySlots])) as Record<Day, typeof daySlots>,
);
export type WeeklyHours = z.infer<typeof weeklyHoursSchema>;

export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h! * 60 + m!;
}

/** Stored JSON → schedule, or null if missing or malformed. */
export function parseWeeklyHours(value: unknown): WeeklyHours | null {
  if (value == null) return null;
  const r = weeklyHoursSchema.safeParse(value);
  return r.success ? r.data : null;
}

export function isOpenAllWeekClosed(h: WeeklyHours) {
  return DAYS.every((d) => h[d].length === 0);
}

// --- India-time clock ---------------------------------------------------------

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const WEEKDAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** Day of week (0 = Monday), minutes since midnight and the calendar date, in India time. */
export function indiaClock(at: Date) {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map((x) => [x.type, x.value]));
  return {
    dayIndex: WEEKDAY_INDEX[p.weekday!]!,
    minutes: Number(p.hour) * 60 + Number(p.minute),
    date: `${p.year}-${p.month}-${p.day}`,
  };
}

/** "9:00 AM", "12:30 PM"; "24:00" (an end time) is "midnight", "00:00" stays "12:00 AM". */
export function formatTime(t: string): string {
  const m = toMinutes(t);
  if (m === 24 * 60) return "midnight";
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "9:00 AM – 9:00 PM, 5:00 PM – 9:00 PM" or "Closed". */
export function formatDay(slots: [string, string][]): string {
  if (slots.length === 0) return "Closed";
  if (slots.length === 1 && slots[0]![0] === "00:00" && slots[0]![1] === "24:00") return "Open 24 hours";
  return slots.map(([a, b]) => `${formatTime(a)} – ${formatTime(b)}`).join(", ");
}

// --- Status ---------------------------------------------------------------------

export interface OpenStatus {
  /** What customers should assume. */
  isOpen: boolean;
  /** true = the owner set it today; false = guessed from the weekly hours. */
  confirmed: boolean;
  /** Short label: "Open now", "Closed now", "Likely open", "Likely closed". */
  label: string;
  /** Extra line, e.g. "Closes at 9:00 PM", "Opens tomorrow at 9:00 AM", or null. */
  detail: string | null;
  /** `detail` as data, so the app can show it in the owner's language. */
  next: NextChange | null;
  /** When the owner set it (ISO), for "updated 2h ago"; null when from hours. */
  setAt: string | null;
}

/** The next opening or closing. offset = days from today (0 = today); time is "HH:MM" ("24:00" = midnight). */
export interface NextChange {
  kind: "opens" | "closes";
  offset: number;
  day: Day;
  time: string;
}

export interface OpenStatusInput {
  weeklyHours: unknown;
  openNow: boolean | null;
  openNowSetAt: Date | string | null;
}

/** The owner's manual status, if it still counts (set today, India time). */
export function manualStatusToday(shop: OpenStatusInput, now = new Date()): boolean | null {
  if (shop.openNow == null || shop.openNowSetAt == null) return null;
  return indiaClock(new Date(shop.openNowSetAt)).date === indiaClock(now).date ? shop.openNow : null;
}

export function computeOpenStatus(shop: OpenStatusInput, now = new Date()): OpenStatus | null {
  const hours = parseWeeklyHours(shop.weeklyHours);
  const clock = indiaClock(now);
  const manual = manualStatusToday(shop, now);
  const current = hours ? currentSlot(hours, clock.dayIndex, clock.minutes) : null;

  if (manual != null) {
    const setAt = new Date(shop.openNowSetAt!).toISOString();
    if (manual) {
      const next = current ? closes(current[1], clock.dayIndex) : null;
      return { isOpen: true, confirmed: true, label: "Open now", detail: describeNext(next), next, setAt };
    }
    // Closed for the rest of today → next opening is tomorrow or later.
    const next = hours ? nextOpening(hours, clock.dayIndex, 24 * 60) : null;
    return { isOpen: false, confirmed: true, label: "Closed now", detail: describeNext(next), next, setAt };
  }

  if (!hours || isOpenAllWeekClosed(hours)) return null;
  if (current) {
    const next = closes(current[1], clock.dayIndex);
    return { isOpen: true, confirmed: false, label: "Likely open", detail: describeNext(next), next, setAt: null };
  }
  const next = nextOpening(hours, clock.dayIndex, clock.minutes);
  return { isOpen: false, confirmed: false, label: "Likely closed", detail: describeNext(next), next, setAt: null };
}

function currentSlot(hours: WeeklyHours, dayIndex: number, minutes: number) {
  return hours[DAYS[dayIndex]!].find(([a, b]) => toMinutes(a) <= minutes && minutes < toMinutes(b)) ?? null;
}

function closes(time: string, dayIndex: number): NextChange {
  return { kind: "closes", offset: 0, day: DAYS[dayIndex]!, time };
}

/** Next opening strictly after `minutes` on `dayIndex`, looking up to a week ahead. */
function nextOpening(hours: WeeklyHours, dayIndex: number, minutes: number): NextChange | null {
  for (let offset = 0; offset < 8; offset++) {
    const d = (dayIndex + offset) % 7;
    const slot = hours[DAYS[d]!].find(([a]) => offset > 0 || toMinutes(a) > minutes);
    if (slot) return { kind: "opens", offset, day: DAYS[d]!, time: slot[0] };
  }
  return null;
}

/** English text for a NextChange. The app has its own (translated) copy of this wording. */
export function describeNext(next: NextChange | null): string | null {
  if (!next) return null;
  if (next.kind === "closes") return next.time === "24:00" ? "Open till midnight" : `Closes at ${formatTime(next.time)}`;
  const when = next.offset === 0 ? "" : next.offset === 1 ? "tomorrow" : DAY_LABELS[next.day];
  // Opening at 00:00 means "from the start of that day": no time needed.
  if (next.time === "00:00" && when) return `Opens ${when}`;
  return `Opens ${when ? `${when} ` : ""}at ${formatTime(next.time)}`;
}

/** schema.org openingHoursSpecification for the shop page's JSON-LD. */
export function openingHoursSpecification(value: unknown) {
  const hours = parseWeeklyHours(value);
  if (!hours) return undefined;
  const specs = DAYS.flatMap((d) =>
    hours[d].map(([opens, closes]) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${DAY_LABELS[d]}`,
      opens,
      closes: closes === "24:00" ? "23:59" : closes,
    })),
  );
  return specs.length ? specs : undefined;
}
