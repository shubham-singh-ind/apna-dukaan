import { ok } from "@/lib/api";
import { clearAdminCookie } from "@/lib/auth";

// POST /api/v1/admin/logout — clears the admin session cookie.
export async function POST() {
  await clearAdminCookie();
  return ok({ signedOut: true });
}
