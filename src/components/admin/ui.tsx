// Shared admin UI primitives (server-safe: no hooks, no "use client").
// Every admin page and component uses these so the panel looks consistent:
// indigo brand on slate, white rounded cards, soft borders.

import Link from "next/link";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// --- Buttons / inputs (class strings so they work on <button>, <a>, <Link>) ---
const btnBase =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50";
export const btn = {
  primary: `${btnBase} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`,
  secondary: `${btnBase} border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50`,
  danger: `${btnBase} bg-red-600 text-white shadow-sm hover:bg-red-700`,
  success: `${btnBase} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`,
  ghost: `${btnBase} text-slate-600 hover:bg-slate-100 hover:text-slate-900`,
  ghostDanger: `${btnBase} text-red-600 hover:bg-red-50`,
  sm: "!px-2.5 !py-1.5 !text-xs",
};

export const input =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50";
export const label = "mb-1 block text-sm font-medium text-slate-700";
export const hint = "mt-1 text-xs text-slate-500";

// --- Layout ---
export function PageHeader({
  title,
  description,
  actions,
  crumbs,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: { href?: string; label: string }[];
}) {
  return (
    <div className="mb-6 space-y-2">
      {crumbs && (
        <nav className="flex items-center gap-1.5 text-sm text-slate-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-slate-300">/</span>}
              {c.href ? (
                <Link href={c.href} className="hover:text-indigo-600">
                  {c.label}
                </Link>
              ) : (
                <span className="text-slate-700">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({
  title,
  description,
  actions,
  children,
  className,
  padded = true,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            {title && <h2 className="font-semibold text-slate-900">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={padded ? "p-5" : undefined}>{children}</div>
    </section>
  );
}

// --- Badges ---
export type Tone = "gray" | "green" | "amber" | "red" | "indigo" | "yellow";
const toneClass: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-600 ring-slate-500/10",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  yellow: "bg-yellow-50 text-yellow-800 ring-yellow-600/20",
};

export function Badge({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        toneClass[tone],
      )}
    >
      {children}
    </span>
  );
}

export type ShopStatusValue = "PENDING" | "APPROVED" | "REJECTED";
export const STATUS_META: Record<ShopStatusValue, { label: string; tone: Tone }> = {
  PENDING: { label: "Pending review", tone: "amber" },
  APPROVED: { label: "Approved", tone: "green" },
  REJECTED: { label: "Rejected", tone: "red" },
};

/** One badge summarising what the public sees: Live / Pending / Rejected / Hidden. */
export function ShopStateBadge({ status, isActive }: { status: ShopStatusValue; isActive: boolean }) {
  if (status !== "APPROVED") return <Badge tone={STATUS_META[status].tone}>{STATUS_META[status].label}</Badge>;
  return isActive ? <Badge tone="green">Live</Badge> : <Badge tone="gray">Hidden</Badge>;
}

// --- Feedback ---
export function Alert({
  tone = "red",
  children,
}: {
  tone?: "red" | "green" | "amber" | "indigo";
  children: React.ReactNode;
}) {
  const cls = {
    red: "border-red-200 bg-red-50 text-red-800",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-900",
  }[tone];
  return <div className={cx("rounded-lg border px-3.5 py-2.5 text-sm", cls)}>{children}</div>;
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          {icon}
        </div>
      )}
      <p className="font-semibold text-slate-900">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-slate-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Initials avatar for owners. */
export function Avatar({ name, muted }: { name: string; muted?: boolean }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      className={cx(
        "flex h-10 w-10 flex-none items-center justify-center rounded-full text-sm font-semibold",
        muted ? "bg-slate-100 text-slate-500" : "bg-indigo-100 text-indigo-700",
      )}
    >
      {initials || "?"}
    </span>
  );
}

/** Square thumbnail with a placeholder. */
export function Thumb({ src, size = "h-12 w-12", icon }: { src?: string | null; size?: string; icon?: React.ReactNode }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={cx(size, "flex-none rounded-lg object-cover ring-1 ring-slate-200")} />
  ) : (
    <span className={cx(size, "flex flex-none items-center justify-center rounded-lg bg-slate-100 text-slate-400")}>
      {icon}
    </span>
  );
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
