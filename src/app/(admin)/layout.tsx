import type { ReactNode } from "react";
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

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

        <nav className="flex-1 space-y-1 p-3" aria-label="Navigasi Admin">
          <Link
            href="/admin"
            className="flex items-center gap-2.5 rounded-md border-l-2 border-primary bg-primary-soft px-3 py-2 text-sm font-medium text-primary-soft-text"
          >
            <LayoutDashboard className="size-4" />
            <span>Ringkasan</span>
          </Link>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <span className="text-sm font-semibold text-slate-900">
            Panel Admin
          </span>
          <Link
            href="/"
            className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Beranda
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
