import type { Metadata } from "next";
import { Suspense } from "react";
import { ExternalLink, Layers } from "lucide-react";
import {
  getServiceStatusTone,
  StatusBadge,
} from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireClient } from "@/lib/auth-guard";
import {
  BILLING_CYCLE_LABELS,
  SERVICE_STATUS_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
} from "@/lib/billing-cycle";
import { formatDateId, formatRupiah } from "@/lib/format";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Layanan Saya",
};

async function PortalServicesContent() {
  const clientUser = await requireClient();

  // Select eksplisit HANYA kolom aman untuk klien — TIDAK PERNAH mengambil costAmount, provider internal, atau credentialRef
  const projects = await prisma.project.findMany({
    where: { clientId: clientUser.clientId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      appUrl: true,
      description: true,
      serviceStatus: true,
      gracePeriodDays: true,
      statusReason: true,
      subscriptionItems: {
        where: { isActive: true },
        orderBy: { nextBillingDate: "asc" },
        select: {
          id: true,
          category: true,
          label: true,
          priceAmount: true,
          billingCycle: true,
          nextBillingDate: true,
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Layanan Aktif
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ringkasan proyek, paket langganan yang berjalan, dan jadwal
          perpanjangan berikutnya.
        </p>
      </div>

      {projects.length === 0 ? (
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Layers className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Belum ada layanan terdaftar
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Hubungi tim kami jika proyek Anda belum muncul pada portal ini.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {projects.map((project) => (
            <Card
              key={project.id}
              className="bg-white border border-slate-200 rounded-lg shadow-none"
            >
              <CardHeader className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {project.name}
                    </h2>
                    <StatusBadge
                      tone={getServiceStatusTone(project.serviceStatus)}
                      label={SERVICE_STATUS_LABELS[project.serviceStatus]}
                      withDot
                    />
                  </div>
                  {project.description && (
                    <p className="text-xs text-slate-600">
                      {project.description}
                    </p>
                  )}
                  {project.appUrl && (
                    <a
                      href={project.appUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline"
                    >
                      <span>{project.appUrl}</span>
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>

                <span className="text-xs text-slate-500">
                  Masa tenggang:{" "}
                  <strong className="font-mono tabular-nums text-slate-700">
                    {project.gracePeriodDays} hari
                  </strong>
                </span>
              </CardHeader>

              <Separator className="bg-slate-200" />

              <div className="overflow-x-auto">
                {project.subscriptionItems.length === 0 ? (
                  <p className="px-5 py-6 text-center text-xs text-slate-500">
                    Belum ada paket langganan berulang yang aktif pada proyek
                    ini.
                  </p>
                ) : (
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow className="border-slate-200 hover:bg-slate-50">
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Paket / Layanan
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Siklus
                        </TableHead>
                        <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Jatuh Tempo Berikutnya
                        </TableHead>
                        <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Biaya per Siklus
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {project.subscriptionItems.map((item) => (
                        <TableRow
                          key={item.id}
                          className="border-slate-100 hover:bg-slate-50/70"
                        >
                          <TableCell className="py-3">
                            <p className="font-medium text-slate-900">
                              {item.label}
                            </p>
                            <p className="text-xs text-slate-500">
                              {SUBSCRIPTION_CATEGORY_LABELS[item.category]}
                            </p>
                          </TableCell>
                          <TableCell className="py-3 text-xs text-slate-700">
                            {BILLING_CYCLE_LABELS[item.billingCycle]}
                          </TableCell>
                          <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-700">
                            {formatDateId(item.nextBillingDate)}
                          </TableCell>
                          <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                            {formatRupiah(decimalToNumber(item.priceAmount))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PortalServicesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-44 bg-slate-200" />
          <Skeleton className="h-56 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <PortalServicesContent />
    </Suspense>
  );
}
