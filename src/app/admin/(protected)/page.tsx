import Link from "next/link";
import { prisma } from "@/lib/db";
import { getAdminSession } from "@/lib/auth";
import { PUBLIC_SHOP_WHERE, SHOP_OWNERS_INCLUDE, ownerNames } from "@/lib/shops";
import { Badge, Card, PageHeader, ShopStateBadge, Thumb, btn, cx, formatDate } from "@/components/admin/ui";
import {
  AlertIcon,
  ArrowRightIcon,
  ClipboardCheckIcon,
  ImageIcon,
  MapPinIcon,
  PlusIcon,
  StoreIcon,
  TagIcon,
  UsersIcon,
} from "@/components/admin/icons";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const session = await getAdminSession();
  const [total, live, pending, owners, categories, localities, noPhotos, noLocation, pendingShops, recent] =
    await Promise.all([
      prisma.shop.count(),
      prisma.shop.count({ where: PUBLIC_SHOP_WHERE }),
      prisma.shop.count({ where: { status: "PENDING" } }),
      prisma.owner.count({ where: { isActive: true } }),
      prisma.category.count({ where: { isActive: true } }),
      prisma.locality.count({ where: { isActive: true } }),
      prisma.shop.count({ where: { ...PUBLIC_SHOP_WHERE, photos: { none: {} } } }),
      prisma.shop.count({ where: { ...PUBLIC_SHOP_WHERE, OR: [{ lat: null }, { lng: null }] } }),
      prisma.shop.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "asc" },
        take: 4,
        include: {
          locality: { select: { name: true } },
          ...SHOP_OWNERS_INCLUDE,
          photos: { orderBy: { sort: "asc" }, take: 1, select: { url: true } },
        },
      }),
      prisma.shop.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          category: { select: { name: true } },
          locality: { select: { name: true } },
          photos: { orderBy: { sort: "asc" }, take: 1, select: { url: true } },
        },
      }),
    ]);

  const stats = [
    { label: "Live shops", value: live, sub: `${total} total`, href: "/admin/shops?state=live", Icon: StoreIcon, tone: "indigo" },
    { label: "Pending review", value: pending, sub: pending ? "Needs your attention" : "All caught up", href: "/admin/approvals", Icon: ClipboardCheckIcon, tone: pending ? "amber" : "slate" },
    { label: "Active owners", value: owners, sub: "Owner app accounts", href: "/admin/owners", Icon: UsersIcon, tone: "emerald" },
    { label: "Categories", value: categories, sub: `${localities} localities`, href: "/admin/categories", Icon: TagIcon, tone: "violet" },
  ] as const;
  const toneCls = {
    indigo: "bg-indigo-50 text-indigo-600",
    amber: "bg-amber-50 text-amber-600",
    emerald: "bg-emerald-50 text-emerald-600",
    violet: "bg-violet-50 text-violet-600",
    slate: "bg-slate-100 text-slate-500",
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <PageHeader
        title={greeting}
        description={session ? `Signed in as ${session.email}` : undefined}
        actions={
          <Link href="/admin/shops/new" className={btn.primary}>
            <PlusIcon className="h-4 w-4" /> Add shop
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, sub, href, Icon, tone }) => (
          <Link
            key={label}
            href={href}
            className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 transition hover:border-indigo-200 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className={cx("flex h-9 w-9 items-center justify-center rounded-lg sm:h-10 sm:w-10", toneCls[tone])}>
                <Icon className="h-5 w-5" />
              </span>
              <ArrowRightIcon className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500" />
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:mt-4 sm:text-3xl">{value}</div>
            <div className="text-sm font-medium text-slate-700">{label}</div>
            <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
          </Link>
        ))}
      </div>

      {(noPhotos > 0 || noLocation > 0) && (
        <div className="flex flex-wrap gap-3">
          {noPhotos > 0 && (
            <Link href="/admin/shops?missing=photos" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm text-amber-900 hover:bg-amber-100">
              <ImageIcon className="h-4 w-4" /> {noPhotos} live {noPhotos === 1 ? "shop has" : "shops have"} no photos
            </Link>
          )}
          {noLocation > 0 && (
            <Link href="/admin/shops?missing=location" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm text-amber-900 hover:bg-amber-100">
              <MapPinIcon className="h-4 w-4" /> {noLocation} live {noLocation === 1 ? "shop has" : "shops have"} no map location
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card
          className="lg:col-span-2"
          title="Waiting for review"
          description="Shops added from the owner app"
          actions={pending > 0 ? <Link href="/admin/approvals" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">Review all</Link> : undefined}
          padded={false}
        >
          {pendingShops.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-10 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <ClipboardCheckIcon className="h-5 w-5" />
              </span>
              <p className="mt-2 text-sm font-medium text-slate-700">Nothing to review</p>
              <p className="text-xs text-slate-500">New owner submissions appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingShops.map((s) => (
                <li key={s.id}>
                  <Link href="/admin/approvals" className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <Thumb src={s.photos[0]?.url} size="h-10 w-10" icon={<StoreIcon className="h-5 w-5" />} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {s.locality.name}
                        {s.owners.length > 0 ? ` · by ${ownerNames(s)}` : ""}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">{formatDate(s.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          className="lg:col-span-3"
          title="Recently added"
          actions={<Link href="/admin/shops" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">All shops</Link>}
          padded={false}
        >
          {recent.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-10 text-center text-sm text-slate-500">
              <AlertIcon className="mb-2 h-5 w-5 text-slate-400" /> No shops yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/shops/${s.id}/edit`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <Thumb src={s.photos[0]?.url} size="h-10 w-10" icon={<StoreIcon className="h-5 w-5" />} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {s.category.name} · {s.locality.name}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <ShopStateBadge status={s.status} isActive={s.isActive} />
                      {s.isFeatured && <Badge tone="yellow">Featured</Badge>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
