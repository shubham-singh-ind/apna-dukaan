// Reads a map position from what an admin pastes: "28.6139, 77.2090" (also "28.6139° N, 77.2090° E"), or a
// Google Maps link. Pure functions, used in the browser (ShopForm) and on the server (short-link resolver).

export interface LatLng {
  lat: number;
  lng: number;
}

const NUM = String.raw`[-+]?\d{1,3}(?:\.\d+)?`;

function point(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat: round(lat), lng: round(lng) };
}

/** 7 decimals is about 1 cm; Google links often carry more. */
function round(n: number) {
  return Math.round(n * 1e7) / 1e7;
}

/** "28.6139, 77.2090", "28.6139 77.2090", "28.6139° N, 77.2090° E", "28.6139,+77.2090". */
export function parseLatLngText(text: string): LatLng | null {
  const s = text.trim().replace(/\+/g, " ");
  const m = s.match(
    new RegExp(String.raw`^\(?\s*(${NUM})\s*°?\s*([NS])?\s*[,;\s]\s*(${NUM})\s*°?\s*([EW])?\s*\)?$`, "i"),
  );
  if (!m) return null;
  let lat = Number(m[1]);
  let lng = Number(m[3]);
  if (m[2]?.toUpperCase() === "S") lat = -Math.abs(lat);
  if (m[4]?.toUpperCase() === "W") lng = -Math.abs(lng);
  return point(lat, lng);
}

/**
 * Coordinates inside a Google Maps URL or page text. The place pin (`!3d…!4d…`) wins over the map centre
 * (`@lat,lng,zoom`), which is only where the map was scrolled to.
 */
export function parseLatLngFromUrl(raw: string): LatLng | null {
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep as is
  }
  const pin = s.match(new RegExp(String.raw`!3d(${NUM})!4d(${NUM})`));
  if (pin) return point(Number(pin[1]), Number(pin[2]));

  // ?q=lat,lng  &query=  &ll=  &destination=  &center=  &sll=
  const param = s.match(
    new RegExp(String.raw`[?&](?:q|query|ll|sll|destination|daddr|center)=(?:loc:)?\s*(${NUM})\s*,\s*\+?(${NUM})`),
  );
  if (param) return point(Number(param[1]), Number(param[2]));

  // /place/28.6,77.2  /search/28.6,+77.2  /dir//28.6,77.2
  const path = s.match(new RegExp(String.raw`/(?:place|search|dir)/+(${NUM})\s*,\s*\+?(${NUM})(?:[/?@]|$)`));
  if (path) return point(Number(path[1]), Number(path[2]));

  const at = s.match(new RegExp(String.raw`@(${NUM}),(${NUM})(?:,|$)`));
  if (at) return point(Number(at[1]), Number(at[2]));
  return null;
}

/** A Google Maps link of any kind (long or short). */
export function isMapLink(text: string): boolean {
  return /^(https?:\/\/)?([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl|g\.co)\//i.test(text.trim());
}

/** Short share links have no coordinates in them; the server has to follow the redirect. */
export function isShortMapLink(text: string): boolean {
  return /^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)\//i.test(text.trim());
}

/** Anything pasted: plain coordinates or a link that already contains them. */
export function parseLocationInput(text: string): LatLng | null {
  return parseLatLngText(text) ?? (isMapLink(text) ? parseLatLngFromUrl(text) : null);
}

export function formatLatLng(p: LatLng): string {
  return `${p.lat}, ${p.lng}`;
}
