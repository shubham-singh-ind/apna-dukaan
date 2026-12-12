import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import AdminNav from "@/components/admin/AdminNav";

// Auth gate for all admin pages except /admin/login (which sits outside this
// route group). Runs on the Node runtime, so JWT_SECRET is available and
// verification works — replacing the Edge-middleware check that couldn't.
export default async function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const pending = await prisma.shop.count({ where: { status: "PENDING" } }).catch(() => 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminNav pending={pending} email={session.email} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
