import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Settings } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ringkasan Admin",
};

async function AdminDashboardContent() {
  const admin = await requireAdmin();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Ringkasan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Selamat datang kembali, {admin.name}.
          </p>
        </div>

        <Link
          href="/admin/pengaturan"
          className={cn(buttonVariants({ variant: "outline", size: "default" }))}
        >
          <Settings className="size-4" />
          <span>Pengaturan Aplikasi</span>
        </Link>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Status Fase 1 — Database &amp; Autentikasi
          </h2>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Skema database, autentikasi dual-role, proteksi akses, dan pengaturan
          aplikasi sudah aktif. Modul klien, aset infrastruktur, dan penagihan
          akan dibangun pada fase berikutnya.
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48 bg-slate-200" />
          <Skeleton className="h-32 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
