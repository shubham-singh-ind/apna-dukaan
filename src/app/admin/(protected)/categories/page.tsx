import { prisma } from "@/lib/db";
import CategoryManager from "@/components/admin/CategoryManager";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { shops: true } } },
  });

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Categories"
        description={`${categories.length} total · ${categories.filter((c) => c.isActive).length} active. Inactive ones are hidden from pickers and the public site.`}
      />
      <CategoryManager
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, isActive: c.isActive, iconUrl: c.iconUrl, keywords: c.keywords ?? "", shops: c._count.shops }))}
      />
    </div>
  );
}
