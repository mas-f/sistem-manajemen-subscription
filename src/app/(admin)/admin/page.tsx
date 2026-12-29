import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Building2, FolderKanban, Server } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ringkasan",
};

async function AdminDashboardContent() {
  const admin = await requireAdmin();

  const [clientCount, projectCount, infraCount] = await Promise.all([
    prisma.client.count({ where: { isActive: true } }),
    prisma.project.count(),
    prisma.infraAsset.count(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Ringkasan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Selamat datang kembali, {admin.name}. Ringkasan KPI finansial penuh
            akan dilengkapi pada Fase 5.
          </p>
        </div>

        <Link
          href="/admin/klien"
          className={cn(buttonVariants({ variant: "default", size: "default" }))}
        >
          <span>Kelola Klien &amp; Proyek</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Klien Aktif
            </span>
            <Building2 className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {clientCount}
            </p>
            <Link
              href="/admin/klien"
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              Lihat daftar klien
            </Link>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Total Proyek
            </span>
            <FolderKanban className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {projectCount}
            </p>
            <Link
              href="/admin/klien"
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              Kelola proyek &amp; status
            </Link>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Aset Infrastruktur
            </span>
            <Server className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {infraCount}
            </p>
            <Link
              href="/admin/infrastruktur"
              className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
            >
              Lihat inventaris
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48 bg-slate-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
          </div>
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
