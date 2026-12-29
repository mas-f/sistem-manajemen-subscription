"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { AdminNav } from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface AdminShellProps {
  userName: string;
  userEmail: string;
  children: ReactNode;
}

function getPageSectionTitle(pathname: string): string {
  if (pathname === "/admin") return "Ringkasan";
  if (pathname.startsWith("/admin/klien")) return "Klien & Proyek";
  if (pathname.startsWith("/admin/infrastruktur")) return "Infrastruktur";
  if (pathname.startsWith("/admin/tagihan")) return "Tagihan & Verifikasi";
  if (pathname.startsWith("/admin/notifikasi")) return "Log Notifikasi";
  if (pathname.startsWith("/admin/audit")) return "Log Audit";
  if (pathname.startsWith("/admin/pengaturan")) return "Pengaturan";
  return "Panel Admin";
}

function SidebarFooter({
  userName,
  userEmail,
}: {
  userName: string;
  userEmail: string;
}) {
  const initial = (userName.trim()[0] ?? "A").toUpperCase();

  return (
    <div className="border-t border-slate-200 p-3">
      <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-900">
            {userName}
          </p>
          <p className="truncate font-mono text-[11px] text-slate-500">
            {userEmail}
          </p>
        </div>
      </div>

      <form action={logoutAction} className="mt-2">
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="w-full justify-start text-slate-600"
        >
          <LogOut className="size-3.5" />
          <span>Keluar</span>
        </Button>
      </form>
    </div>
  );
}

export function AdminShell({
  userName,
  userEmail,
  children,
}: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const sectionTitle = getPageSectionTitle(pathname);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar (240px flat) */}
      <aside className="hidden w-[240px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex sticky top-0 h-screen">
        <div className="flex h-14 shrink-0 items-center border-b border-slate-200 px-5">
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

        <AdminNav />

        <SidebarFooter userName={userName} userEmail={userEmail} />
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {/* Mobile Drawer Trigger */}
            <div className="lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Buka menu navigasi"
                    >
                      <Menu className="size-4" />
                    </Button>
                  }
                />
                <SheetContent
                  side="left"
                  className="w-[260px] p-0 bg-white border-r border-slate-200 shadow-sm"
                >
                  <SheetHeader className="flex h-14 flex-row items-center border-b border-slate-200 px-5 py-0">
                    <SheetTitle className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
                      <span
                        className="inline-block size-2 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                      <span>KelolaHub</span>
                    </SheetTitle>
                  </SheetHeader>
                  <div className="flex flex-1 flex-col overflow-hidden">
                    <AdminNav onNavigate={() => setMobileOpen(false)} />
                    <SidebarFooter userName={userName} userEmail={userEmail} />
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">Admin</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="font-semibold text-slate-900">{sectionTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="hidden font-mono tabular-nums sm:inline">
              WIB (Asia/Jakarta)
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
