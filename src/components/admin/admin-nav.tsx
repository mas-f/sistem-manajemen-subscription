"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  ReceiptText,
  Server,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Utama",
    items: [
      {
        href: "/admin",
        label: "Ringkasan",
        icon: LayoutDashboard,
        exact: true,
      },
    ],
  },
  {
    title: "Operasional",
    items: [
      {
        href: "/admin/klien",
        label: "Klien & Proyek",
        icon: Building2,
      },
      {
        href: "/admin/infrastruktur",
        label: "Infrastruktur",
        icon: Server,
      },
      {
        href: "/admin/tagihan",
        label: "Tagihan & Verifikasi",
        icon: ReceiptText,
      },
    ],
  },
  {
    title: "Sistem",
    items: [
      {
        href: "/admin/notifikasi",
        label: "Notifikasi",
        icon: Bell,
      },
      {
        href: "/admin/audit",
        label: "Log Audit",
        icon: ClipboardList,
      },
      {
        href: "/admin/pengaturan",
        label: "Pengaturan",
        icon: Settings,
      },
    ],
  },
];

interface AdminNavProps {
  onNavigate?: () => void;
}

export function AdminNav({ onNavigate }: AdminNavProps) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Navigasi Admin">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <p className="px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            {group.title}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
                    isActive
                      ? "border-l-2 border-primary bg-primary-soft text-primary-soft-text"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      isActive ? "text-primary" : "text-slate-500",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
