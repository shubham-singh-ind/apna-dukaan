import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { searchShops } from "@/lib/search";
import NearbyShops from "@/components/NearbyShops";
import { CategoryIcon, MapPinIcon, SearchIcon, StoreIcon, XIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Search shops" };

type SearchParams = Promise<{ q?: string; category?: string; locality?: string; open?: string; near?: string }>;

// Search + browse in one page. Filters are plain links (GET params), so it works with no JavaScript;
// only the "near me" button in <NearbyShops> uses JS.
export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const query = sp.q?.trim().slice(0, 100) ?? "";
  const openNow = sp.open === "1";

  const [{ shops, related }, categories, localities] = await Promise.all([
    searchShops({ q: query, category: sp.category, locality: sp.locality, openNow }),
    prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.locality.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  const params = { q: query || undefined, category: sp.category, locality: sp.locality, open: openNow ? "1" : undefined };
  const href = (change: Partial<typeof params>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, ...change })) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `/search?${s}` : "/search";
  };

  const category = categories.find((c) => c.slug === sp.category);
  const locality = localities.find((l) => l.id === sp.locality);
  const filtered = Boolean(query || category || locality || openNow);

  // "dawai" also searched Medical Store, chemist…: say so, so the results make sense.
  const alsoSearched = related.slice(0, 5);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Find a shop</h1>

      <form method="get" action="/search" role="search" className="space-y-3">
        <div className="flex items-center gap-2 rounded-full border border-cream-300 bg-white p-1.5 shadow-sm focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
          <span className="pl-3 text-slate-400">
            <SearchIcon className="h-5 w-5" />
          </span>
          <input
            name="q"
            type="search"
            defaultValue={query}
            list="search-suggestions"
            placeholder="Shop name or “dawai”"
            className="min-w-0 flex-1 bg-transparent px-1 py-2 text-slate-900 outline-none placeholder:text-slate-400"
            aria-label="Search shops"
            enterKeyHint="search"
            autoComplete="off"
            autoFocus={!filtered}
          />
          {/* Keep the chosen filters when searching again. */}
          {category && <input type="hidden" name="category" value={category.slug} />}
          {locality && <input type="hidden" name="locality" value={locality.id} />}
          {openNow && <input type="hidden" name="open" value="1" />}
          <button className="rounded-full bg-brand-700 px-5 py-2 font-medium text-white hover:bg-brand-800">Search</button>
        </div>
        <datalist id="search-suggestions">
          {categories.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
          {localities.map((l) => (
            <option key={l.id} value={l.name} />
          ))}
        </datalist>
      </form>

      {/* Filters */}
      <div className="space-y-2">
        <Chips label="Show">
          <Chip href={href({ open: openNow ? undefined : "1" })} active={openNow}>
            <span className={`h-2 w-2 rounded-full ${openNow ? "bg-white" : "bg-emerald-500"}`} /> Open now
          </Chip>
          {categories.map((c) => (
            <Chip key={c.id} href={href({ category: c.slug === sp.category ? undefined : c.slug })} active={c.slug === sp.category}>
              <CategoryIcon slug={c.slug} iconUrl={c.iconUrl} className="h-4 w-4" imageClassName="h-5 w-5" />
              {c.name}
            </Chip>
          ))}
        </Chips>
        {localities.length > 1 && (
          <Chips label="Area">
            {localities.map((l) => (
              <Chip key={l.id} href={href({ locality: l.id === sp.locality ? undefined : l.id })} active={l.id === sp.locality}>
                <MapPinIcon className="h-4 w-4" />
                {l.name}
              </Chip>
            ))}
          </Chips>
        )}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">
            {shops.length} {shops.length === 1 ? "shop" : "shops"}
          </span>
          {query && (
            <>
              {" "}for <span className="font-medium text-slate-900">&ldquo;{query}&rdquo;</span>
            </>
          )}
          {category && <> in {category.name}</>}
          {locality && <> · {locality.name}</>}
          {openNow && <> · open now</>}
          {alsoSearched.length > 0 && (
            <span className="block text-xs text-slate-500">Also searched: {alsoSearched.join(", ")}</span>
          )}
        </p>
        {filtered && (
          <Link href="/search" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            <XIcon className="h-4 w-4" /> Clear all
          </Link>
        )}
      </div>

      {shops.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-dashed border-cream-300 bg-white px-4 py-10 text-center">
          <StoreIcon className="mx-auto h-10 w-10 text-brand-200" />
          <div>
            <p className="font-semibold text-slate-900">No shops found</p>
            <p className="text-sm text-slate-500">
              {openNow ? "Nothing matching is open right now. " : ""}Try a shorter word, or pick a category.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {openNow && <Chip href={href({ open: undefined })}>Include closed shops</Chip>}
            {categories.slice(0, 6).map((c) => (
              <Chip key={c.id} href={`/search?category=${c.slug}`}>
                <CategoryIcon slug={c.slug} iconUrl={c.iconUrl} className="h-4 w-4" imageClassName="h-5 w-5" />
                {c.name}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        // ?near=1 (home "Near me") asks for the location straight away and sorts nearest first.
        <NearbyShops shops={shops} autoLocate={sp.near === "1"} />
      )}
    </div>
  );
}

/** One horizontally scrolling row of chips (wraps on wide screens). */
function Chips({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      <span className="flex-none text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      {children}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-pressed={active}
      className={`inline-flex flex-none items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-brand-700 bg-brand-700 text-white"
          : "border-cream-300 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
      }`}
    >
      {children}
    </Link>
  );
}
