import { isShortMapLink, parseLatLngFromUrl, type LatLng } from "@/lib/geo-link";

// Server-only: turns a Google Maps short link (maps.app.goo.gl/…) into coordinates by following its redirects.
// Only Google hosts are ever fetched (no open proxy / SSRF), with a hop limit and a timeout.
//
// Coordinates are taken only from the redirect URLs (place pin `!3d…!4d…`, `@lat,lng`, `?q=lat,lng`). The page
// itself is never read: without JavaScript its map centre is where the *server* is (checked: a link to India
// Gate gave a point in Indore), so it would silently save a wrong location.

const MAX_HOPS = 6;
const TIMEOUT_MS = 8000;

function allowedHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "maps.app.goo.gl" || h === "goo.gl" || h === "g.co") return true;
  return /^(www\.|maps\.|consent\.)?google\.(com|co\.in|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/.test(h);
}

export class MapLinkError extends Error {}

export async function resolveMapLink(input: string): Promise<LatLng> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new MapLinkError("That doesn't look like a link.");
  }
  if (!isShortMapLink(url.href) && !allowedHost(url.hostname)) {
    throw new MapLinkError("Only Google Maps links are supported.");
  }

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const headers = { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" };
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (url.protocol !== "https:" || !allowedHost(url.hostname)) {
      throw new MapLinkError("The link points outside Google Maps.");
    }
    const found = parseLatLngFromUrl(url.href);
    if (found) return found;

    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", headers, signal, cache: "no-store" });
    } catch {
      throw new MapLinkError("Couldn't open the link. Try again, or paste the coordinates.");
    }
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    await res.body?.cancel();
    if (!res.ok) throw new MapLinkError(`Google Maps answered ${res.status}. Paste the coordinates instead.`);
    break;
  }
  throw new MapLinkError(
    "This link has no exact location in it. Open it in Google Maps, tap the shop's pin and share again, or copy the coordinates.",
  );
}
