import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";

async function AuthenticatedAdminShell({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();

  return (
    <AdminShell userName={admin.name} userEmail={admin.email}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex bg-background">
          <div className="hidden w-[240px] border-r border-slate-200 bg-white lg:block" />
          <div className="flex-1 p-6 space-y-4">
            <Skeleton className="h-8 w-48 bg-slate-200" />
            <Skeleton className="h-48 w-full rounded-lg bg-slate-200" />
          </div>
        </div>
      }
    >
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
