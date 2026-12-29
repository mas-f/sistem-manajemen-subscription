"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const PORTAL_NAV_ITEMS = [
  { href: "/portal", label: "Beranda", exact: true },
  { href: "/portal/tagihan", label: "Tagihan", exact: false },
  { href: "/portal/layanan", label: "Layanan", exact: false },
];

export function PortalNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1" aria-label="Navigasi Portal Klien">
      {PORTAL_NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm",
              isActive
                ? "bg-primary-soft text-primary-soft-text"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
