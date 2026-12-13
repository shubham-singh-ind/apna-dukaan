// Customer shop search: friendly to how people type here (Hinglish, Hindi script, small typos, several words).
// - Every word must match somewhere: shop name, category, locality, address or description.
// - A word that is one of a category's **search words** (admin → Categories, e.g. "dawai, दवाई, chemist")
//   finds that category's shops and also searches its other words. A few built-in groups cover common
//   Hinglish words even before an admin adds any (BUILTIN_GROUPS).
// - Small typos are forgiven against those word lists ("kiraana" → kirana, "mitai" → mithai).
// - Ranked: name matches first, then category/area, then the rest; the word as typed beats a related word;
//   featured/verified break ties.
// - Optional filters: category slug, locality id, "open now" (owner's status today or the weekly hours).

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { PUBLIC_SHOP_WHERE } from "@/lib/shops";
import { computeOpenStatus } from "@/lib/open-status";
import { toCardData, CARD_INCLUDE, type CardRow } from "@/lib/shop-cards";
import { normalizeText, parseKeywords } from "@/lib/keywords";

export { normalizeText, parseKeywords };

// Built-in starting point; categories' own search words (admin) add to these.
const BUILTIN_GROUPS: string[][] = [
  ["grocery", "kirana", "general store", "provision", "ration", "supermarket", "mart", "daily needs"],
  ["medical", "medicine", "chemist", "pharmacy", "dawai", "dawa", "dawakhana", "medicos"],
  ["sweets", "sweet", "mithai", "halwai", "mishthan"],
  ["vegetable", "vegetables", "sabzi", "sabji", "fruits", "fruit", "phal"],
  ["dairy", "milk", "doodh", "paneer"],
  ["bakery", "cake", "bakers"],
  ["mobile", "phone", "smartphone", "recharge"],
  ["electronics", "electrical", "electric", "bijli"],
  ["clothes", "clothing", "garments", "kapda", "kapde", "boutique", "fashion"],
  ["tailor", "darzi", "stitching"],
  ["hardware", "paint", "sanitary", "plumbing"],
  ["restaurant", "dhaba", "food", "khana", "hotel", "cafe"],
  ["salon", "parlour", "parlor", "barber", "beauty"],
  ["stationery", "books", "kitab", "copy"],
  ["meat", "chicken", "mutton", "fish"],
];

const MAX_WORDS = 6;

export interface WordGroup {
  words: string[];
  /** Set for a category's group: a match also finds every shop in that category. */
  categoryId?: string;
  categoryName?: string;
}

export interface QueryWord {
  /** The word as typed first, then related words. */
  variants: string[];
  /** Categories this word points to (from their search words). */
  categoryIds: string[];
  /** Related words shown to the user ("Also searched"). */
  related: string[];
}

/** Word groups: built-in ones plus one per category (its name, slug and search words). */
export function buildGroups(categories: { id: string; name: string; slug: string; keywords: string | null }[]): WordGroup[] {
  return [
    ...BUILTIN_GROUPS.map((words) => ({ words })),
    ...categories.map((c) => ({
      categoryId: c.id,
      categoryName: c.name,
      words: [...new Set([normalizeText(c.name), normalizeText(c.slug.replace(/-/g, " ")), ...parseKeywords(c.keywords)])],
    })),
  ];
}

/** Edit distance (insert/delete/replace/swap), stopping early once it exceeds `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const A = [...a];
  const B = [...b];
  let prev2: number[] = [];
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[B.length];
}

/** Typos allowed for a word of this length: none under 4 letters, 1 up to 6, 2 from 7. */
function typoBudget(word: string): number {
  const n = [...word].length;
  return n < 4 ? 0 : n <= 6 ? 1 : 2;
}

/** The words of a query, each with related words and the categories it points to. */
export function expandQuery(q: string, groups: WordGroup[] = BUILTIN_GROUPS.map((words) => ({ words }))): QueryWord[] {
  const text = normalizeText(q);
  if (!text) return [];
  const out: QueryWord[] = [];
  let rest = ` ${text} `;

  const add = (typed: string, matched: WordGroup[]) => {
    const variants = new Set([typed]);
    for (const g of matched) g.words.forEach((w) => variants.add(w));
    if ([...typed].length > 3 && typed.endsWith("s")) variants.add(typed.slice(0, -1)); // "sweets" → "sweet"
    const categoryIds = matched.flatMap((g) => (g.categoryId ? [g.categoryId] : []));
    const related = [
      ...matched.flatMap((g) => (g.categoryName ? [g.categoryName] : [])),
      ...[...variants].filter((v) => v !== typed),
    ];
    out.push({ variants: [...variants], categoryIds: [...new Set(categoryIds)], related: [...new Set(related)] });
  };

  // Multi-word terms first ("general store", "medical store"), so they count as one word.
  const phrases = [...new Set(groups.flatMap((g) => g.words.filter((w) => w.includes(" "))))].sort(
    (a, b) => b.length - a.length,
  );
  for (const p of phrases) {
    if (out.length >= MAX_WORDS) break;
    if (rest.includes(` ${p} `)) {
      add(p, groups.filter((g) => g.words.includes(p)));
      rest = rest.replace(` ${p} `, " ");
    }
  }

  for (const w of rest.trim().split(" ").filter(Boolean)) {
    if (out.length >= MAX_WORDS) break;
    if ([...w].length < 2 && !/\d/.test(w)) continue;
    let matched = groups.filter((g) => g.words.includes(w));
    if (matched.length === 0) {
      // Forgive a typo, but only against the word lists (never against shop names).
      const budget = typoBudget(w);
      let best = budget + 1;
      for (const g of budget > 0 ? groups : []) {
        for (const gw of g.words) {
          if (gw.includes(" ")) continue;
          const d = editDistance(w, gw, budget);
          if (d < best) {
            best = d;
            matched = [g];
          } else if (d === best && !matched.includes(g)) {
            matched.push(g);
          }
        }
      }
      if (best > budget) matched = [];
    }
    add(w, matched);
  }
  return out;
}

function wordWhere(word: QueryWord): Prisma.ShopWhereInput {
  return {
    OR: [
      ...(word.categoryIds.length ? [{ categoryId: { in: word.categoryIds } }] : []),
      ...word.variants.flatMap((v) => [
        { name: { contains: v } },
        { category: { name: { contains: v } } },
        { category: { slug: { contains: v.replace(/\s+/g, "-") } } },
        { locality: { name: { contains: v } } },
        { address: { contains: v } },
        { description: { contains: v } },
      ]),
    ],
  };
}

function score(shop: CardRow & { address: string; description: string | null }, words: QueryWord[]): number {
  const name = normalizeText(shop.name);
  const cat = normalizeText(shop.category.name);
  const loc = normalizeText(shop.locality.name);
  const other = normalizeText(`${shop.address} ${shop.description ?? ""}`);
  let s = 0;
  for (const word of words) {
    let best = word.categoryIds.includes(shop.categoryId) ? 5 : 0;
    for (const [i, v] of word.variants.entries()) {
      let hit = 0;
      if (name.startsWith(v)) hit = 8;
      else if (new RegExp(`(^|\\s)${escapeRe(v)}`).test(name)) hit = 6;
      else if (name.includes(v)) hit = 4;
      if (cat.includes(v)) hit = Math.max(hit, 5);
      if (loc.includes(v)) hit = Math.max(hit, 3);
      if (!hit && other.includes(v)) hit = 1;
      // The word as typed (variants[0]) counts more than a related word.
      best = Math.max(best, i === 0 ? hit * 1.5 : hit);
    }
    s += best;
  }
  return s + (shop.isFeatured ? 1 : 0) + (shop.verified ? 0.5 : 0);
}

/** Keeps the first spelling of each word ("Medical Store" wins over "medical store"). */
function dedupeCaseless(list: string[]): string[] {
  const seen = new Set<string>();
  return list.filter((w) => {
    const k = normalizeText(w);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface SearchOptions {
  q?: string;
  category?: string;
  locality?: string;
  openNow?: boolean;
}

export async function searchShops({ q = "", category, locality, openNow }: SearchOptions) {
  const words = q.trim()
    ? expandQuery(
        q,
        buildGroups(
          await prisma.category.findMany({
            where: { isActive: true },
            select: { id: true, name: true, slug: true, keywords: true },
          }),
        ),
      )
    : [];
  const rows = await prisma.shop.findMany({
    where: {
      ...PUBLIC_SHOP_WHERE,
      ...(category ? { category: { slug: category } } : {}),
      ...(locality ? { localityId: locality } : {}),
      ...(words.length ? { AND: words.map(wordWhere) } : {}),
    },
    include: CARD_INCLUDE,
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    take: 200,
  });

  const now = new Date();
  let ranked = rows.map((r) => ({ row: r, score: words.length ? score(r, words) : 0, open: computeOpenStatus(r, now) }));
  if (openNow) ranked = ranked.filter((r) => r.open?.isOpen);
  if (words.length) ranked.sort((a, b) => b.score - a.score);
  return {
    shops: ranked.slice(0, 60).map((r) => toCardData(r.row, now)),
    /** Related words and categories that were searched too, for "Also searched: …". */
    related: dedupeCaseless(words.flatMap((w) => w.related)),
  };
}
