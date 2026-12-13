import { prisma } from "@/lib/db";
import OwnerManager from "@/components/admin/OwnerManager";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminOwnersPage() {
  const owners = await prisma.owner.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { shops: { select: { shop: { select: { id: true, name: true } } }, orderBy: { shop: { name: "asc" } } } },
  });
  const active = owners.filter((o) => o.isActive).length;

  return (
    <div>
      <PageHeader
        title="Shop owners"
        description={`Accounts for the Apna Dukaan owner app · ${owners.length} total · ${active} active`}
      />
      <OwnerManager
        owners={owners.map((o) => ({
          id: o.id,
          name: o.name,
          username: o.username,
          phone: o.phone,
          isActive: o.isActive,
          shops: o.shops.map((l) => l.shop),
        }))}
      />
    </div>
  );
}
