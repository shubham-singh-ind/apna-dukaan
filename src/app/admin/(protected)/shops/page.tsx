import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { PUBLIC_SHOP_WHERE, SHOP_OWNERS_INCLUDE, ownerNames } from "@/lib/shops";
import ShopRowActions from "@/components/admin/ShopRowActions";
import { Badge, EmptyState, PageHeader, ShopStateBadge, Thumb, btn, cx, formatDate, input } from "@/components/admin/ui";
import { BadgeCheckIcon, PlusIcon, SearchIcon, StoreIcon } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

const STATES = [
  { value: "", label: "All" },
  { value: "live", label: "Live" },
  { value: "pending", label: "Pending" },
  { value: "rejected", label: "Rejected" },
  { value: "hidden", label: "Hidden" },
] as const;

type SP = Promise<{ q?: string; state?: string; category?: string; locality?: string; missing?: string }>;

// Shop management list. Filters are plain GET params (server-rendered, no client JS):
// q (name/address/phone), state, category, locality, missing=photos|location.
export default async function AdminShopsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const state = sp.state ?? "";

  const and: Prisma.ShopWhereInput[] = [];
  if (q) and.push({ OR: [{ name: { contains: q } }, { address: { contains: q } }, { phone: { contains: q } }] });
  if (state === "live") and.push(PUBLIC_SHOP_WHERE);
  if (state === "pending") and.push({ status: "PENDING" });
  if (state === "rejected") and.push({ status: "REJECTED" });
  if (state === "hidden") and.push({ status: "APPROVED", isActive: false });
  if (sp.category) and.push({ categoryId: sp.category });
  if (sp.locality) and.push({ localityId: sp.locality });
  if (sp.missing === "photos") and.push({ photos: { none: {} } });
  if (sp.missing === "location") and.push({ OR: [{ lat: null }, { lng: null }] });

  const [shops, total, categories, localities] = await Promise.all([
    prisma.shop.findMany({
      where: { AND: and },
      include: {
        category: { select: { name: true } },
        locality: { select: { name: true } },
        ...SHOP_OWNERS_INCLUDE,
        photos: { orderBy: { sort: "asc" }, take: 1, select: { url: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.shop.count(),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.locality.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const filtered = and.length > 0;
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged = { q, state, category: sp.category ?? "", locality: sp.locality ?? "", missing: sp.missing ?? "", ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/shops?${s}` : "/admin/shops";
  };

  return (
    <div>
      <PageHeader
        title="Shops"
        description={filtered ? `${shops.length} of ${total} shops match` : `${total} shops`}
        actions={
          <Link href="/admin/shops/new" className={btn.primary}>
            <PlusIcon className="h-4 w-4" /> Add shop
          </Link>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/60 p-1 text-sm sm:inline-flex">
          {STATES.map((s) => (
            <Link
              key={s.value}
              href={qs({ state: s.value })}
              className={cx(
                "rounded-md px-3 py-1.5 font-medium transition",
                state === s.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
              )}
            >
              {s.label}
            </Link>
          ))}
        </div>

        <form className="flex flex-wrap gap-2" action="/admin/shops">
          {state && <input type="hidden" name="state" value={state} />}
          {sp.missing && <input type="hidden" name="missing" value={sp.missing} />}
          <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Search name, address or phone" className={cx(input, "pl-9")} />
          </div>
          <select name="category" defaultValue={sp.category ?? ""} className={cx(input, "sm:!w-44")}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select name="locality" defaultValue={sp.locality ?? ""} className={cx(input, "sm:!w-44")}>
            <option value="">All localities</option>
            {localities.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <button className={btn.secondary}>Filter</button>
          {filtered && (
            <Link href="/admin/shops" className={btn.ghost}>
              Clear
            </Link>
          )}
        </form>

        {sp.missing && (
          <p className="text-sm text-slate-600">
            Showing shops with no {sp.missing === "photos" ? "photos" : "map location"}.{" "}
            <Link href={qs({ missing: "" })} className="font-medium text-indigo-600 hover:underline">Show all</Link>
          </p>
        )}
      </div>

      {shops.length === 0 ? (
        filtered ? (
          <EmptyState icon={<SearchIcon className="h-6 w-6" />} title="No shops match" action={<Link href="/admin/shops" className={btn.secondary}>Clear filters</Link>}>
            Try a different search or filter.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<StoreIcon className="h-6 w-6" />}
            title="No shops yet"
            action={<Link href="/admin/shops/new" className={btn.primary}><PlusIcon className="h-4 w-4" /> Add your first shop</Link>}
          >
            Add shops yourself, or create owner accounts so shopkeepers can add theirs from the app.
          </EmptyState>
        )
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <ul className="divide-y divide-slate-100">
            {shops.map((s) => (
              <li key={s.id} className={cx("flex items-center gap-4 px-4 py-3 hover:bg-slate-50 sm:px-5", !s.isActive && "bg-slate-50/60")}>
                <Link href={`/admin/shops/${s.id}/edit`} className="flex min-w-0 flex-1 items-center gap-4">
                  <Thumb src={s.photos[0]?.url} icon={<StoreIcon className="h-5 w-5" />} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className={cx("truncate font-medium", s.isActive ? "text-slate-900" : "text-slate-500")}>{s.name}</span>
                      {s.verified && <BadgeCheckIcon className="h-4 w-4 flex-none text-indigo-500" />}
                    </div>
                    <p className="truncate text-sm text-slate-500">
                      {s.category.name} · {s.locality.name}
                      {s.owners.length > 0 && (
                        <span className="text-slate-400">
                          {" "}
                          · Owner{s.owners.length > 1 ? "s" : ""}: {ownerNames(s)}
                        </span>
                      )}
                    </p>
                    <div className="mt-1 sm:hidden">
                      <ShopStateBadge status={s.status} isActive={s.isActive} />
                    </div>
                  </div>
                  <div className="hidden flex-col items-end gap-1 sm:flex">
                    <div className="flex gap-1">
                      {s.isFeatured && <Badge tone="yellow">Featured</Badge>}
                      <ShopStateBadge status={s.status} isActive={s.isActive} />
                    </div>
                    <span className="text-xs text-slate-400">Added {formatDate(s.createdAt)}</span>
                  </div>
                </Link>
                <ShopRowActions id={s.id} name={s.name} isActive={s.isActive} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
