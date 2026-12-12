import { prisma } from "@/lib/db";
import LocalityManager from "@/components/admin/LocalityManager";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminLocalitiesPage() {
  const localities = await prisma.locality.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { shops: true } } },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Localities"
        description={`${localities.length} total · ${localities.filter((l) => l.isActive).length} active. Inactive ones are hidden from pickers and the public site.`}
      />
      <LocalityManager
        localities={localities.map((l) => ({ id: l.id, name: l.name, pincode: l.pincode, city: l.city, isActive: l.isActive, shops: l._count.shops }))}
      />
    </div>
  );
}
