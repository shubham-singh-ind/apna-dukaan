// Tiny in-memory fixed-window rate limiter. Fine for the single Node process on
// Plesk; would need Redis or similar if the app ever runs on several instances.
const hits = new Map<string, { count: number; resetAt: number }>();

/** Returns true if the call is allowed, false if `key` is over `limit` per `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    return true;
  }
  entry.count++;
  return entry.count <= limit;
}

export function clearRateLimit(key: string): void {
  hits.delete(key);
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}
