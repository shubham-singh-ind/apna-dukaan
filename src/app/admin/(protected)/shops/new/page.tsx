import Link from "next/link";
import { prisma } from "@/lib/db";
import ShopForm from "@/components/admin/ShopForm";
import { Alert, PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function NewShopPage() {
  const [categories, localities] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.locality.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="max-w-3xl">
      <PageHeader
        crumbs={[{ href: "/admin/shops", label: "Shops" }, { label: "New" }]}
        title="Add a shop"
        description="You can add photos right after creating it."
      />
      {categories.length === 0 || localities.length === 0 ? (
        <Alert tone="amber">
          You need at least one{" "}
          <Link href="/admin/categories" className="font-medium underline">category</Link> and one{" "}
          <Link href="/admin/localities" className="font-medium underline">locality</Link> before adding a shop.
        </Alert>
      ) : (
        <ShopForm categories={categories} localities={localities} />
      )}
    </div>
  );
}
