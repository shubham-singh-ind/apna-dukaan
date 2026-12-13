import Link from "next/link";
import { MapPinIcon, BadgeCheckIcon, StarIcon, StoreIcon, CategoryIcon } from "./icons";
import { formatDistance } from "@/lib/distance";

export interface ShopCardData {
  id: string;
  name: string;
  verified: boolean;
  isFeatured: boolean;
  lat: number | null;
  lng: number | null;
  category: { name: string; slug?: string; iconUrl?: string | null };
  locality: { name: string };
  photos: { url: string }[];
  /** From computeOpenStatus on the server (see lib/shop-cards.ts); null = no hours and no status today. */
  openStatus?: { label: string; isOpen: boolean; confirmed: boolean } | null;
}

// Shop card. Server-renderable and client-renderable (no server-only imports),
// so it works inside the NearbyShops client component too.
export default function ShopCard({
  shop,
  distanceKm,
}: {
  shop: ShopCardData;
  distanceKm?: number | null;
}) {
  const photo = shop.photos[0]?.url;
  const status = shop.openStatus;

  return (
    <Link
      href={`/shop/${shop.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-cream-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-cream-100">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={shop.name}
            loading="lazy"
            decoding="async"
            // Crop from the bottom: the shop's name board is usually at the top of the photo.
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-brand-200">
            <StoreIcon className="h-10 w-10" />
          </div>
        )}
        {shop.isFeatured && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950 shadow-sm">
            <StarIcon className="h-3 w-3" />
            Featured
          </span>
        )}
        {typeof distanceKm === "number" && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-medium text-slate-700 shadow-sm">
            <MapPinIcon className="h-3 w-3 text-brand-600" />
            {formatDistance(distanceKm)}
          </span>
        )}
        {status && (
          <span
            className={`absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold shadow-sm ${
              status.isOpen ? "bg-emerald-600 text-white" : "bg-white/95 text-slate-700"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.isOpen ? "bg-white" : status.confirmed ? "bg-red-500" : "bg-slate-400"}`} />
            {status.label}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-tight text-slate-900 group-hover:text-brand-700">{shop.name}</h3>
          {shop.verified && <BadgeCheckIcon className="h-5 w-5 flex-none text-brand-600" />}
        </div>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
          <MapPinIcon className="h-4 w-4 flex-none text-slate-400" />
          {shop.locality.name}
        </p>
        <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-cream-100 px-2 py-0.5 text-xs text-slate-700">
          {shop.category.iconUrl && (
            <CategoryIcon slug={shop.category.slug ?? ""} iconUrl={shop.category.iconUrl} imageClassName="-ml-0.5 h-4 w-4" />
          )}
          {shop.category.name}
        </span>
      </div>
    </Link>
  );
}
