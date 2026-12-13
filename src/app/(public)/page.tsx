import Link from "next/link";
import { prisma } from "@/lib/db";
import { PUBLIC_SHOP_WHERE } from "@/lib/shops";
import { searchShops } from "@/lib/search";
import { CARD_INCLUDE, toCardData } from "@/lib/shop-cards";
import { type ShopCardData } from "@/components/ShopCard";
import NearbyShops from "@/components/NearbyShops";
import {
  SearchIcon,
  CategoryIcon,
  MapPinIcon,
  ArrowRightIcon,
  StoreIcon,
  ClockIcon,
  MessageIcon,
  ShieldCheckIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";

const HOME_OPEN_COUNT = 4;

export default async function HomePage() {
  let categories: { id: string; name: string; slug: string; iconUrl: string | null }[] = [];
  let localities: { id: string; name: string; pincode: string }[] = [];
  let featured: ShopCardData[] = [];
  let openNow: ShopCardData[] = [];
  let dbConnected = true;

  try {
    const [cats, locs, featuredRows, open] = await Promise.all([
      prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.locality.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.shop.findMany({
        where: { isFeatured: true, ...PUBLIC_SHOP_WHERE },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: CARD_INCLUDE,
      }),
      searchShops({ openNow: true }),
    ]);
    categories = cats;
    localities = locs;
    const now = new Date();
    featured = featuredRows.map((r) => toCardData(r, now));
    // Open now, owner-confirmed first; featured ones are already shown above.
    openNow = open.shops
      .filter((s) => !s.isFeatured)
      .sort((a, b) => Number(b.openStatus?.confirmed) - Number(a.openStatus?.confirmed))
      .slice(0, HOME_OPEN_COUNT);
  } catch {
    dbConnected = false;
  }

  if (!dbConnected) {
    return (
      <div className="space-y-3 py-16 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.png" alt="Apna Dukaan" width={112} height={112} className="mx-auto h-28 w-28" />
        <p className="text-slate-500">The deploy is live. Connect a database to load shops.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Hero: brand badge, one search box, quick ways in. */}
      <section className="relative overflow-hidden rounded-3xl border border-cream-200 bg-cream-100 px-5 pb-6 pt-7 text-center sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-300/30 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-brand-200/40 blur-2xl"
        />
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo.png"
            alt=""
            width={96}
            height={96}
            fetchPriority="high"
            className="mx-auto h-24 w-24 drop-shadow-md sm:h-28 sm:w-28"
          />
          <p className="mt-3 text-sm font-medium italic text-brand-600">Apna Sheher, Apni Dukaan</p>
          <h1 className="mt-1 text-[1.75rem] font-extrabold leading-tight tracking-tight text-brand-800 sm:text-4xl">
            Find trusted shops near you
          </h1>
          <p className="mx-auto mt-2 max-w-md text-slate-600">
            See what&rsquo;s open, then call or WhatsApp the shop directly.
          </p>

          <form
            action="/search"
            method="get"
            role="search"
            className="mx-auto mt-5 flex max-w-lg items-center gap-2 rounded-full border border-cream-300 bg-white p-1.5 shadow-lg shadow-brand-900/5 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100"
          >
            <span className="pl-3 text-slate-400">
              <SearchIcon className="h-5 w-5" />
            </span>
            <input
              name="q"
              type="search"
              list="home-suggestions"
              placeholder="Try “kirana” or “dawai”"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-slate-900 outline-none placeholder:text-slate-400"
              aria-label="Search shops"
              enterKeyHint="search"
              autoComplete="off"
            />
            <button className="rounded-full bg-brand-700 px-5 py-2 font-semibold text-white hover:bg-brand-800">
              Search
            </button>
          </form>
          <datalist id="home-suggestions">
            {categories.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
            {localities.map((l) => (
              <option key={l.id} value={l.name} />
            ))}
          </datalist>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-sm">
            <QuickLink href="/search?open=1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Open now
            </QuickLink>
            <QuickLink href="/search?near=1">
              <MapPinIcon className="h-4 w-4 text-brand-600" /> Near me
            </QuickLink>
            <QuickLink href="/search">
              <StoreIcon className="h-4 w-4 text-brand-600" /> All shops
            </QuickLink>
          </div>
        </div>
      </section>

      {/* Categories: icon tiles, 4 across on a phone. */}
      {categories.length > 0 && (
        <section>
          <SectionTitle title="What do you need?" />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3 lg:grid-cols-8">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/search?category=${c.slug}`}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition hover:bg-white hover:shadow-sm"
              >
                <span
                  className={
                    c.iconUrl
                      ? "flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-cream-200 transition group-hover:ring-brand-300"
                      : "flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 transition group-hover:bg-brand-700 group-hover:text-white"
                  }
                >
                  <CategoryIcon slug={c.slug} iconUrl={c.iconUrl} className="h-7 w-7" imageClassName="h-12 w-12" />
                </span>
                <span className="line-clamp-2 text-xs font-medium leading-tight text-slate-800 sm:text-sm">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Open right now */}
      {openNow.length > 0 && (
        <section>
          <SectionTitle
            title={
              <span className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>
                Open right now
              </span>
            }
            href="/search?open=1"
            linkText="See all"
          />
          <NearbyShops shops={openNow} showButton={false} sortByDistance={false} />
        </section>
      )}

      {/* Featured shops */}
      {featured.length > 0 && (
        <section>
          <SectionTitle title="Featured shops" href="/search" linkText="View all" />
          {/* Auto-detects location on load and shows distance on each card;
              featured order is preserved (no re-sort, no button). */}
          <NearbyShops shops={featured} autoLocate showButton={false} sortByDistance={false} />
        </section>
      )}

      {/* Areas */}
      {localities.length > 0 && (
        <section>
          <SectionTitle title="Browse by area" />
          <div className="flex flex-wrap gap-2">
            {localities.map((l) => (
              <Link
                key={l.id}
                href={`/search?locality=${l.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:border-brand-300 hover:text-brand-700"
              >
                <MapPinIcon className="h-4 w-4 text-brand-500" />
                {l.name}
                <span className="text-slate-400">· {l.pincode}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Why use it */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Benefit icon={<ClockIcon className="h-5 w-5" />} title="Know before you go">
          Shops mark themselves open or closed, so you don&rsquo;t walk to a shut door.
        </Benefit>
        <Benefit icon={<MessageIcon className="h-5 w-5" />} title="Talk to the shop directly">
          Call or WhatsApp the owner. No middleman, no extra charges.
        </Benefit>
        <Benefit icon={<ShieldCheckIcon className="h-5 w-5" />} title="Real local shops">
          Every shop is checked by our team before it appears here.
        </Benefit>
      </section>
    </div>
  );
}

function SectionTitle({ title, href, linkText }: { title: React.ReactNode; href?: string; linkText?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      {href && (
        <Link href={href} className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
          {linkText}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function QuickLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white/80 px-3 py-1.5 font-medium text-slate-700 shadow-sm hover:border-brand-300 hover:text-brand-700"
    >
      {children}
    </Link>
  );
}

function Benefit({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-cream-200 bg-white p-4">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        {icon}
      </span>
      <div>
        <p className="font-semibold text-slate-900">{title}</p>
        <p className="text-sm text-slate-600">{children}</p>
      </div>
    </div>
  );
}
