"use client";

import CatalogManager from "./CatalogManager";

type Category = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  shops: number;
};

export default function CategoryManager({ categories }: { categories: Category[] }) {
  return (
    <CatalogManager
      endpoint="/api/v1/admin/categories"
      noun="category"
      items={categories}
      fields={[
        { key: "name", placeholder: "Category name" },
        { key: "slug", placeholder: "slug", editOnly: true, className: "w-40" },
      ]}
      title={(c) => String(c.name)}
      subtitle={(c) => `/${c.slug}`}
    />
  );
}
