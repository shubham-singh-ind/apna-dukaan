import { SHOP_OWNERS_INCLUDE, shopOwners } from "@/lib/shops";
import Link from "next/link";
import { prisma } from "@/lib/db";
import ShopOwnerPanel from "@/components/admin/ShopOwnerPanel";
import { Avatar, EmptyState, PageHeader, Thumb, btn, cx, formatDate } from "@/components/admin/ui";
import { ClipboardCheckIcon, ClockIcon, ExternalLinkIcon, MapPinIcon, PencilIcon, PhoneIcon, StoreIcon } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

// Shops added by owners in the app, waiting for review (oldest first). Hidden
// from the public site until approved.
export default async function AdminApprovalsPage() {
  const shops = await prisma.shop.findMany({
    where: { status: "PENDING" },
    include: {
      category: { select: { name: true } },
      locality: { select: { name: true, city: true } },
      ...SHOP_OWNERS_INCLUDE,
      photos: { orderBy: { sort: "asc" }, take: 4, select: { id: true, url: true } },
      _count: { select: { photos: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Approvals"
        description={
          shops.length
            ? `${shops.length} shop${shops.length === 1 ? "" : "s"} waiting for review, oldest first`
            : "Shops added from the owner app appear here before going live."
        }
      />

      {shops.length === 0 ? (
        <EmptyState icon={<ClipboardCheckIcon className="h-6 w-6" />} title="All caught up">
          There&apos;s nothing to review right now.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {shops.map((s) => (
            <li key={s.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="grid gap-0 md:grid-cols-[1fr_18rem]">
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">{s.name}</h2>
                      <p className="text-sm text-slate-500">
                        {s.category.name} · {s.locality.name}, {s.locality.city}
                      </p>
                    </div>
                    <Link href={`/admin/shops/${s.id}/edit`} className={cx(btn.ghost, btn.sm)}>
                      <PencilIcon className="h-4 w-4" /> Edit
                    </Link>
                  </div>

                  {s.photos.length > 0 ? (
                    <div className="flex gap-2">
                      {s.photos.map((p) => (
                        <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                          <Thumb src={p.url} size="h-20 w-20 sm:h-24 sm:w-24" />
                        </a>
                      ))}
                      {s._count.photos > s.photos.length && (
                        <span className="flex h-20 w-20 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500 sm:h-24 sm:w-24">
                          +{s._count.photos - s.photos.length}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      <StoreIcon className="h-4 w-4" /> No photos added
                    </div>
                  )}

                  {s.description && <p className="line-clamp-3 text-sm text-slate-600">{s.description}</p>}

                  <dl className="grid gap-2 text-sm sm:grid-cols-2">
                    <Detail icon={<MapPinIcon className="h-4 w-4" />}>
                      {s.address}
                      {s.lat != null && s.lng != null && (
                        <a href={`https://www.google.com/maps?q=${s.lat},${s.lng}`} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-indigo-600 hover:underline">
                          map <ExternalLinkIcon className="h-3 w-3" />
                        </a>
                      )}
                    </Detail>
                    <Detail icon={<PhoneIcon className="h-4 w-4" />}>{s.phone ?? <span className="text-slate-400">No phone</span>}</Detail>
                    <Detail icon={<ClockIcon className="h-4 w-4" />}>{s.hours ?? <span className="text-slate-400">No hours</span>}</Detail>
                  </dl>
                </div>

                <div className="flex flex-col gap-4 border-t border-slate-100 bg-slate-50/70 p-5 md:border-l md:border-t-0">
                  {s.owners.length > 0 ? (
                    <div className="space-y-2">
                      {shopOwners(s).map((o) => (
                        <div key={o.id} className="flex items-center gap-3">
                          <Avatar name={o.name} />
                          <div className="min-w-0 text-sm">
                            <p className="truncate font-medium text-slate-900">{o.name}</p>
                            <p className="truncate text-slate-500">@{o.username}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No owner account</p>
                  )}
                  <p className="text-xs text-slate-500">Submitted {formatDate(s.createdAt)}</p>
                  <div className="mt-auto">
                    <ShopOwnerPanel shopId={s.id} status={s.status} rejectedReason={s.rejectedReason} compact />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Detail({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-slate-700">
      <span className="mt-0.5 flex-none text-slate-400">{icon}</span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}
