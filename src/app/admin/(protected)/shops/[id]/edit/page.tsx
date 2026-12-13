import { SHOP_OWNERS_INCLUDE, ownerNames, shopOwners } from "@/lib/shops";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { parseWeeklyHours } from "@/lib/open-status";
import ShopForm from "@/components/admin/ShopForm";
import PhotoManager from "@/components/admin/PhotoManager";
import ShopOwnerPanel from "@/components/admin/ShopOwnerPanel";
import { Alert, Card, PageHeader, ShopStateBadge, btn, formatDate } from "@/components/admin/ui";
import { ExternalLinkIcon } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

export default async function EditShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { id } = await params;
  const { created } = await searchParams;

  const [shop, categories, localities, owners] = await Promise.all([
    prisma.shop.findUnique({
      where: { id },
      include: { photos: { orderBy: { sort: "asc" } }, ...SHOP_OWNERS_INCLUDE },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.locality.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.owner.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, username: true },
    }),
  ]);

  if (!shop) notFound();
  const isLive = shop.status === "APPROVED" && shop.isActive;

  return (
    <div>
      <PageHeader
        crumbs={[{ href: "/admin/shops", label: "Shops" }, { label: shop.name }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {shop.name} <ShopStateBadge status={shop.status} isActive={shop.isActive} />
          </span>
        }
        description={`Added ${formatDate(shop.createdAt)} · last updated ${formatDate(shop.updatedAt)}${shop.owners.length > 0 ? ` · managed by ${ownerNames(shop)}` : ""}`}
        actions={
          isLive ? (
            <a href={`/shop/${shop.id}`} target="_blank" rel="noreferrer" className={btn.secondary}>
              <ExternalLinkIcon className="h-4 w-4" /> View public page
            </a>
          ) : undefined
        }
      />

      {created && (
        <div className="mb-5">
          <Alert tone="green">Shop created. Add some photos so it stands out.</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ShopForm
            categories={categories}
            localities={localities}
            shop={{
              id: shop.id,
              name: shop.name,
              categoryId: shop.categoryId,
              localityId: shop.localityId,
              address: shop.address,
              lat: shop.lat,
              lng: shop.lng,
              phone: shop.phone,
              whatsapp: shop.whatsapp,
              hours: shop.hours,
              weeklyHours: parseWeeklyHours(shop.weeklyHours),
              description: shop.description,
              verified: shop.verified,
              isFeatured: shop.isFeatured,
            }}
          />
        </div>
        <div className="space-y-6">
          <Card title="Approval & owners">
            <ShopOwnerPanel
              shopId={shop.id}
              status={shop.status}
              rejectedReason={shop.rejectedReason}
              shopOwners={shopOwners(shop)}
              owners={owners}
            />
          </Card>
          <PhotoManager shopId={shop.id} photos={shop.photos.map((p) => ({ id: p.id, url: p.url }))} />
        </div>
      </div>
    </div>
  );
}
