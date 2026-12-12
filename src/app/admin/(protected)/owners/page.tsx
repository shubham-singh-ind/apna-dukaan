import { prisma } from "@/lib/db";
import OwnerManager from "@/components/admin/OwnerManager";

export const dynamic = "force-dynamic";

export default async function AdminOwnersPage() {
  const owners = await prisma.owner.findMany({
    orderBy: { name: "asc" },
    include: { shops: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Shop owners</h1>
        <p className="text-sm text-gray-500">
          Accounts for the Apna Dukaan owner app · {owners.length} total ·{" "}
          {owners.filter((o) => o.isActive).length} active
        </p>
      </div>
      <OwnerManager
        owners={owners.map((o) => ({
          id: o.id,
          name: o.name,
          username: o.username,
          phone: o.phone,
          isActive: o.isActive,
          shops: o.shops,
        }))}
      />
    </div>
  );
}
