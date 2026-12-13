// Text helpers for search words, with no other imports, so scripts (prisma/seed-category-keywords.ts) can use them.

/** Lowercase, Unicode-normalised, nukta dropped (सब्ज़ी = सब्जी), punctuation removed. Keeps Hindi vowel signs. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\s&'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "dawai, दवाई\nchemist" → ["dawai", "दवाई", "chemist"]: trimmed, lowercased, no duplicates. */
export function parseKeywords(text: string | null | undefined): string[] {
  if (!text) return [];
  return [...new Set(text.split(/[,\n;]+/).map(normalizeText).filter((w) => w.length > 0 && w.length <= 40))];
}
