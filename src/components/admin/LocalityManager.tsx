"use client";

import CatalogManager from "./CatalogManager";

type Locality = {
  id: string;
  name: string;
  pincode: string;
  city: string;
  isActive: boolean;
  shops: number;
};

export default function LocalityManager({ localities }: { localities: Locality[] }) {
  return (
    <CatalogManager
      endpoint="/api/v1/admin/localities"
      noun="locality"
      items={localities}
      fields={[
        { key: "name", placeholder: "Locality name" },
        { key: "pincode", placeholder: "Pincode", className: "w-28" },
        { key: "city", placeholder: "City", className: "w-40" },
      ]}
      title={(l) => String(l.name)}
      subtitle={(l) => `${l.pincode} · ${l.city}`}
    />
  );
}
