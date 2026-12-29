import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { PortalNav } from "@/components/portal/portal-nav";
import { Button } from "@/components/ui/button";
import { requireClient } from "@/lib/auth-guard";

async function PortalHeaderUser() {
  const clientUser = await requireClient();

  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right md:block">
        <p className="text-xs font-medium text-slate-900">{clientUser.name}</p>
        <p className="font-mono text-[11px] text-slate-500">
          {clientUser.email}
        </p>
      </div>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut className="size-3.5" />
          <span className="hidden sm:inline">Keluar</span>
        </Button>
      </form>
    </div>
  );
}

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 h-14 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              href="/portal"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900"
            >
              <span
                className="inline-block size-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>KelolaHub</span>
              <span className="hidden text-xs font-normal text-slate-500 sm:inline">
                Portal Klien
              </span>
            </Link>

            <Suspense fallback={<div className="h-7 w-40" />}>
              <PortalNav />
            </Suspense>
          </div>

          <Suspense fallback={<div className="h-8 w-24" />}>
            <PortalHeaderUser />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
