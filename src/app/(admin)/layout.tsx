import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth-guard";

async function AdminHeaderUser() {
  const admin = await requireAdmin();

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-xs font-medium text-slate-900">{admin.name}</p>
        <p className="font-mono text-[11px] text-slate-500">{admin.email}</p>
      </div>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut className="size-3.5" />
          <span>Keluar</span>
        </Button>
      </form>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="hidden w-[240px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900"
          >
            <span
              className="inline-block size-2 rounded-full bg-primary"
              aria-hidden="true"
            />
            <span>KelolaHub</span>
          </Link>
        </div>

        <Suspense fallback={<div className="p-3" />}>
          <AdminNav />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900 lg:hidden"
            >
              <span
                className="inline-block size-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>KelolaHub</span>
            </Link>
            <span className="hidden text-sm font-semibold text-slate-900 lg:inline">
              Panel Admin
            </span>
          </div>

          <Suspense fallback={<div className="h-8 w-24" />}>
            <AdminHeaderUser />
          </Suspense>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
