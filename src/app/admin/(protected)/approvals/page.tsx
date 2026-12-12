import Link from "next/link";
import { prisma } from "@/lib/db";
import ShopOwnerPanel from "@/components/admin/ShopOwnerPanel";

export const dynamic = "force-dynamic";

// Shops added by owners in the app, waiting for review. Hidden from the public
// site until approved.
export default async function AdminApprovalsPage() {
  const shops = await prisma.shop.findMany({
    where: { status: "PENDING" },
    include: {
      category: true,
      locality: true,
      owner: { select: { name: true, username: true } },
      photos: { orderBy: { sort: "asc" }, take: 1 },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Approvals</h1>
        <p className="text-sm text-gray-500">{shops.length} shop(s) waiting for review</p>
      </div>
      {shops.length === 0 && <p className="rounded border p-6 text-center text-gray-500">Nothing to review. 🎉</p>}
      <ul className="space-y-3">
        {shops.map((s) => (
          <li key={s.id} className="flex gap-4 rounded border p-4">
            {s.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.photos[0].url} alt="" className="h-20 w-20 rounded object-cover" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded bg-gray-100 text-xs text-gray-400">No photo</div>
            )}
            <div className="flex-1 space-y-1 text-sm">
              <div className="flex flex-wrap items-baseline gap-2">
                <Link href={`/admin/shops/${s.id}/edit`} className="text-base font-semibold hover:underline">
                  {s.name}
                </Link>
                <span className="text-gray-500">
                  {s.category.name} · {s.locality.name}, {s.locality.city}
                </span>
              </div>
              <p className="text-gray-600">{s.address}</p>
              {s.description && <p className="line-clamp-2 text-gray-500">{s.description}</p>}
              <p className="text-xs text-gray-400">
                Added {s.createdAt.toISOString().slice(0, 10)}
                {s.owner ? ` by ${s.owner.name} (@${s.owner.username})` : ""}
              </p>
              <ShopOwnerPanel shopId={s.id} status={s.status} rejectedReason={s.rejectedReason} ownerId={s.ownerId} owners={[]} compact />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
