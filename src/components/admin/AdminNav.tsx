"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "./ui";
import {
  ClipboardCheckIcon,
  DashboardIcon,
  LogOutIcon,
  MapPinIcon,
  MenuIcon,
  StoreIcon,
  TagIcon,
  UsersIcon,
  XIcon,
} from "./icons";

const NAV = [
  { href: "/admin", label: "Dashboard", Icon: DashboardIcon, exact: true },
  { href: "/admin/shops", label: "Shops", Icon: StoreIcon },
  { href: "/admin/approvals", label: "Approvals", Icon: ClipboardCheckIcon, badge: "pending" as const },
  { href: "/admin/owners", label: "Owners", Icon: UsersIcon },
  { href: "/admin/categories", label: "Categories", Icon: TagIcon },
  { href: "/admin/localities", label: "Localities", Icon: MapPinIcon },
];

// Sidebar on desktop, slide-over drawer on mobile. Highlights the current
// section and shows the pending-approvals count.
export default function AdminNav({ pending, email }: { pending: number; email?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/v1/admin/logout", { method: "POST" }).catch(() => null);
    router.push("/admin/login");
    router.refresh();
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
        <StoreIcon className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block font-bold tracking-tight text-slate-900">Apna Dukaan</span>
        <span className="block text-xs text-slate-500">Admin</span>
      </span>
    </Link>
  );

  const panel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-5">
        {brand}
        <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu">
          <XIcon />
        </button>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV.map(({ href, label, Icon, exact, badge }) => {
          const active = isActive(href, exact);
          return (
            <Link
              key={href}
              href={href}
              className={cx(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className={cx("h-5 w-5", active ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-500")} />
              <span className="flex-1">{label}</span>
              {badge === "pending" && pending > 0 && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">{pending}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-3">
        {email && <p className="truncate px-3 pb-2 text-xs text-slate-500" title={email}>{email}</p>}
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
        >
          <StoreIcon className="h-5 w-5 text-slate-400" /> View site
        </a>
        <button
          onClick={signOut}
          disabled={signingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
        >
          <LogOutIcon className="h-5 w-5 text-slate-400" /> {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        {brand}
        <button onClick={() => setOpen(true)} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Open menu">
          <MenuIcon />
          {pending > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white lg:block">{panel}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">{panel}</aside>
        </div>
      )}
    </>
  );
}
