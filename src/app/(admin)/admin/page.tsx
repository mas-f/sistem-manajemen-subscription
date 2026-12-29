import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AlertCircle,
  Banknote,
  Clock,
  Plus,
  Server,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  ProfitabilityChart,
  type MonthlyProfitabilityPoint,
} from "@/components/admin/dashboard/profitability-chart";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
import { WhatsappActionButton } from "@/components/admin/notifications/whatsapp-action-button";
import {
  getServiceStatusTone,
  StatusBadge,
} from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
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
import type { ServiceStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth-guard";
import {
  BILLING_CYCLE_LABELS,
  daysUntilDate,
  normalizeToMonthly,
  SERVICE_STATUS_LABELS,
} from "@/lib/billing-cycle";
import { formatDateId, formatRupiah } from "@/lib/format";
import { getDisplayInvoiceStatus } from "@/lib/invoice-calc";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Ringkasan",
};

const STATUS_SEVERITY: Record<ServiceStatus, number> = {
  ACTIVE: 1,
  GRACE_PERIOD: 2,
  SUSPENDED: 3,
};

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

async function AdminDashboardContent() {
  await requireAdmin();

  const now = new Date();
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfSixMonthsAgo = new Date(
    now.getFullYear(),
    now.getMonth() - 5,
    1,
  );
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);
  const in30Days = new Date(now);
  in30Days.setDate(in30Days.getDate() + 30);

  const [
    clients,
    allInfraAssets,
    paidInvoices6m,
    outstandingInvoices,
    upcomingInfraAssets,
  ] = await Promise.all([
    prisma.client.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        projects: {
          select: {
            id: true,
            serviceStatus: true,
            subscriptionItems: {
              where: { isActive: true },
              select: {
                id: true,
                priceAmount: true,
                costAmount: true,
                billingCycle: true,
              },
            },
          },
        },
      },
    }),
    prisma.infraAsset.findMany({
      select: {
        costAmount: true,
        billingCycle: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        status: "PAID",
        paidAt: { gte: startOfSixMonthsAgo },
      },
      select: {
        paidAt: true,
        subtotalAmount: true,
        taxAmount: true,
        totalCostAmount: true,
        paymentFeeAmount: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        status: { in: ["UNPAID", "WAITING_VERIFICATION"] },
      },
      orderBy: [{ status: "desc" }, { dueDate: "asc" }],
      select: {
        id: true,
        invoiceNo: true,
        status: true,
        dueDate: true,
        totalAmount: true,
        client: { select: { name: true } },
        project: { select: { name: true } },
      },
    }),
    prisma.infraAsset.findMany({
      where: { renewalDate: { lte: in30Days } },
      orderBy: { renewalDate: "asc" },
      select: {
        id: true,
        label: true,
        provider: true,
        costAmount: true,
        billingCycle: true,
        renewalDate: true,
      },
    }),
  ]);

  // 1. MRR & Tabel Profitabilitas per Klien
  const clientProfitability = clients.map((client) => {
    let activePackageCount = 0;
    let monthlyRevenue = 0;
    let monthlyCost = 0;
    let worstStatus: ServiceStatus | null = null;

    for (const proj of client.projects) {
      if (
        !worstStatus ||
        STATUS_SEVERITY[proj.serviceStatus] > STATUS_SEVERITY[worstStatus]
      ) {
        worstStatus = proj.serviceStatus;
      }
      for (const sub of proj.subscriptionItems) {
        activePackageCount += 1;
        monthlyRevenue += normalizeToMonthly(
          decimalToNumber(sub.priceAmount),
          sub.billingCycle,
        );
        monthlyCost += normalizeToMonthly(
          decimalToNumber(sub.costAmount),
          sub.billingCycle,
        );
      }
    }

    const netMargin = monthlyRevenue - monthlyCost;
    const marginPct =
      monthlyRevenue > 0 ? Math.round((netMargin / monthlyRevenue) * 100) : 0;

    return {
      id: client.id,
      name: client.name,
      activePackageCount,
      monthlyRevenue,
      monthlyCost,
      netMargin,
      marginPct,
      worstStatus,
    };
  });

  const totalMrr = clientProfitability.reduce(
    (sum, row) => sum + row.monthlyRevenue,
    0,
  );

  // Estimasi modal infrastruktur bulanan dari seluruh InfraAsset
  const estimatedMonthlyInfraCost = allInfraAssets.reduce(
    (sum, a) =>
      sum + normalizeToMonthly(decimalToNumber(a.costAmount), a.billingCycle),
    0,
  );

  // 2. KPI Bulan Berjalan (ex-PPN, Modal+Fee, Margin Bersih)
  const paidThisMonth = paidInvoices6m.filter(
    (inv) => inv.paidAt && inv.paidAt >= startOfCurrentMonth,
  );
  const omzetBulanIniExPpn = paidThisMonth.reduce(
    (sum, inv) => sum + decimalToNumber(inv.subtotalAmount),
    0,
  );
  const ppnBulanIni = paidThisMonth.reduce(
    (sum, inv) => sum + decimalToNumber(inv.taxAmount),
    0,
  );
  const modalDanFeeBulanIni = paidThisMonth.reduce(
    (sum, inv) =>
      sum +
      decimalToNumber(inv.totalCostAmount) +
      decimalToNumber(inv.paymentFeeAmount),
    0,
  );
  const marginBersihBulanIni = omzetBulanIniExPpn - modalDanFeeBulanIni;
  const marginBersihPct =
    omzetBulanIniExPpn > 0
      ? Math.round((marginBersihBulanIni / omzetBulanIniExPpn) * 100)
      : 0;

  // 3. Piutang Belum Lunas & Antrean Aksi Segera
  const totalPiutang = outstandingInvoices.reduce(
    (sum, inv) => sum + decimalToNumber(inv.totalAmount),
    0,
  );
  const waitingVerificationCount = outstandingInvoices.filter(
    (inv) => inv.status === "WAITING_VERIFICATION",
  ).length;

  const urgentInvoices = outstandingInvoices
    .filter(
      (inv) =>
        inv.status === "WAITING_VERIFICATION" ||
        (inv.status === "UNPAID" && inv.dueDate <= in7Days),
    )
    .slice(0, 8);

  // 4. Data Grafik 6 Bulan Terakhir
  const chartBuckets = new Map<string, MonthlyProfitabilityPoint>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    chartBuckets.set(key, {
      monthLabel: `${MONTH_SHORT_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
      omzetExPpn: 0,
      modalDanFee: 0,
      marginBersih: 0,
    });
  }

  for (const inv of paidInvoices6m) {
    if (!inv.paidAt) continue;
    const key = `${inv.paidAt.getFullYear()}-${inv.paidAt.getMonth()}`;
    const bucket = chartBuckets.get(key);
    if (!bucket) continue;
    const rev = decimalToNumber(inv.subtotalAmount);
    const costAndFee =
      decimalToNumber(inv.totalCostAmount) +
      decimalToNumber(inv.paymentFeeAmount);
    bucket.omzetExPpn += rev;
    bucket.modalDanFee += costAndFee;
    bucket.marginBersih += rev - costAndFee;
  }

  const chartData = Array.from(chartBuckets.values());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Ringkasan Profitabilitas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kesehatan cashflow, margin bersih riil (ex-PPN), antrean verifikasi,
            dan jadwal modal infrastruktur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/tagihan"
            className={cn(buttonVariants({ variant: "outline", size: "default" }))}
          >
            <span>Lihat Tagihan</span>
          </Link>
          <Link
            href="/admin/tagihan/baru"
            className={cn(buttonVariants({ variant: "default", size: "default" }))}
          >
            <Plus className="size-4" />
            <span>Buat Tagihan</span>
          </Link>
        </div>
      </div>

      {/* 5 Kartu KPI Datar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <span className="text-xs font-medium text-slate-600">
              MRR (Bulanan)
            </span>
            <TrendingUp className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {formatRupiah(totalMrr)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Dinormalisasi dari langganan aktif
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Omzet Lunas (ex-PPN)
            </span>
            <Banknote className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {formatRupiah(omzetBulanIniExPpn)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {ppnBulanIni > 0
                ? `PPN terpisah: ${formatRupiah(ppnBulanIni)}`
                : "Bulan berjalan (tanpa PPN)"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Modal &amp; Fee Bulan Ini
            </span>
            <Wallet className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {formatRupiah(modalDanFeeBulanIni)}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
              Est. infra/bln: {formatRupiah(estimatedMonthlyInfraCost)}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Margin Bersih Bulan Ini
            </span>
            <TrendingUp className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p
              className={`font-mono text-2xl font-medium tabular-nums ${
                marginBersihBulanIni < 0
                  ? "text-[#9F1239]"
                  : "text-[#065F46]"
              }`}
            >
              {formatRupiah(marginBersihBulanIni)}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
              Margin: {marginBersihPct}% dari omzet ex-PPN
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5">
            <span className="text-xs font-medium text-slate-600">
              Piutang Belum Lunas
            </span>
            <Clock className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {formatRupiah(totalPiutang)}
            </p>
            <Link
              href="/admin/tagihan"
              className="mt-1 inline-block text-[11px] font-medium text-primary hover:underline"
            >
              {waitingVerificationCount} menunggu verifikasi
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* 2 Panel Operasional Seimbang */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Kiri: Antrean Aksi Segera */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Antrean Aksi Segera
              </h2>
              <p className="text-xs text-slate-500">
                Bukti menunggu verifikasi dan tagihan jatuh tempo ≤ 7 hari /
                lewat jadwal.
              </p>
            </div>
            <Link
              href="/admin/tagihan"
              className="text-xs font-medium text-primary hover:underline"
            >
              Semua
            </Link>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="p-0">
            {urgentInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <AlertCircle className="size-5 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  Tidak ada antrean mendesak
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Semua pembayaran terverifikasi dan tidak ada tagihan jatuh
                  tempo dekat.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {urgentInvoices.map((inv) => {
                  const displayStatus = getDisplayInvoiceStatus(
                    inv.status,
                    inv.dueDate,
                    now,
                  );
                  const waTemplate =
                    displayStatus === "OVERDUE"
                      ? "GRACE_PERIOD"
                      : "REMINDER_H3";

                  return (
                    <div
                      key={inv.id}
                      className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/tagihan/${inv.id}`}
                            className="font-mono text-xs font-medium text-slate-900 hover:text-primary hover:underline"
                          >
                            {inv.invoiceNo}
                          </Link>
                          <InvoiceStatusBadge status={displayStatus} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-600">
                          {inv.client.name} · Jatuh tempo{" "}
                          <span className="font-mono tabular-nums">
                            {formatDateId(inv.dueDate)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
                          {formatRupiah(decimalToNumber(inv.totalAmount))}
                        </span>
                        {inv.status === "UNPAID" && (
                          <WhatsappActionButton
                            invoiceId={inv.id}
                            templateType={waTemplate}
                            label="WA"
                            size="xs"
                          />
                        )}
                        <Link
                          href={`/admin/tagihan/${inv.id}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          {inv.status === "WAITING_VERIFICATION"
                            ? "Verifikasi"
                            : "Detail"}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kanan: Pengingat Modal Infrastruktur Internal */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pengingat Modal Infrastruktur Internal
              </h2>
              <p className="text-xs text-slate-500">
                Aset VPS &amp; Domain tim yang perlu diperpanjang ≤ 30 hari ke
                depan.
              </p>
            </div>
            <Link
              href="/admin/infrastruktur"
              className="text-xs font-medium text-primary hover:underline"
            >
              Inventaris
            </Link>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="p-0">
            {upcomingInfraAssets.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <Server className="size-5 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-900">
                  Tidak ada perpanjangan aset dalam 30 hari
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Jadwal perpanjangan VPS dan domain tim dalam kondisi aman.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingInfraAssets.map((asset) => {
                  const daysLeft = daysUntilDate(asset.renewalDate, now);
                  return (
                    <div
                      key={asset.id}
                      className="flex flex-col gap-1.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-900">
                          {asset.label}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {asset.provider} ·{" "}
                          {BILLING_CYCLE_LABELS[asset.billingCycle]} ·{" "}
                          <span className="font-mono tabular-nums">
                            {formatDateId(asset.renewalDate)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 sm:justify-end">
                        {daysLeft < 0 ? (
                          <StatusBadge tone="critical" label="Lewat Jadwal" />
                        ) : daysLeft <= 14 ? (
                          <StatusBadge
                            tone="warning"
                            label={`${daysLeft} hari`}
                          />
                        ) : (
                          <span className="font-mono text-[11px] tabular-nums text-slate-500">
                            {daysLeft}h lagi
                          </span>
                        )}
                        <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
                          {formatRupiah(decimalToNumber(asset.costAmount))}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Grafik Batang Komparasi 6 Bulan Terakhir */}
      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Komparasi 6 Bulan Terakhir (Omzet ex-PPN vs Modal+Fee vs Margin
            Bersih)
          </h2>
          <p className="text-xs text-slate-500">
            Dihitung dari invoice berstatus Lunas per bulan pembayaran.
          </p>
        </CardHeader>
        <Separator className="bg-slate-200" />
        <CardContent className="pt-4">
          <ProfitabilityChart data={chartData} />
        </CardContent>
      </Card>

      {/* Tabel Profitabilitas per Klien */}
      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Profitabilitas per Klien (Estimasi Bulanan)
          </h2>
          <p className="text-xs text-slate-500">
            Normalisasi bulanan dari seluruh item langganan aktif setiap klien.
          </p>
        </CardHeader>
        <Separator className="bg-slate-200" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-200 hover:bg-slate-50">
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Nama Klien
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Paket Aktif
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Omzet / Bln
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Modal / Bln
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Margin Bersih / Bln
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Margin %
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Status Layanan
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clientProfitability.map((row) => (
                <TableRow
                  key={row.id}
                  className="border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-3 font-medium text-slate-900">
                    <Link
                      href={`/admin/klien/${row.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {row.name}
                    </Link>
                  </TableCell>
                  <TableCell className="py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                    {row.activePackageCount}
                  </TableCell>
                  <TableCell className="py-3 text-right font-mono text-[13px] tabular-nums text-slate-900">
                    {formatRupiah(row.monthlyRevenue)}
                  </TableCell>
                  <TableCell className="py-3 text-right font-mono text-[13px] tabular-nums text-slate-600">
                    {formatRupiah(row.monthlyCost)}
                  </TableCell>
                  <TableCell
                    className={`py-3 text-right font-mono text-[13px] font-medium tabular-nums ${
                      row.netMargin < 0 ? "text-[#9F1239]" : "text-[#065F46]"
                    }`}
                  >
                    {formatRupiah(row.netMargin)}
                  </TableCell>
                  <TableCell
                    className={`py-3 text-right font-mono text-xs font-medium tabular-nums ${
                      row.marginPct < 0 ? "text-[#9F1239]" : "text-slate-700"
                    }`}
                  >
                    {row.marginPct}%
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    {row.worstStatus ? (
                      <StatusBadge
                        tone={getServiceStatusTone(row.worstStatus)}
                        label={SERVICE_STATUS_LABELS[row.worstStatus]}
                        withDot
                      />
                    ) : (
                      <StatusBadge tone="neutral" label="Belum Ada Proyek" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
