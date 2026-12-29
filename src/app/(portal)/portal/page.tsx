import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  ReceiptText,
  ShieldAlert,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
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
import { requireClient } from "@/lib/auth-guard";
import { formatDateId, formatRupiah } from "@/lib/format";
import { getDisplayInvoiceStatus } from "@/lib/invoice-calc";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Portal Klien",
};

async function ClientPortalDashboardContent() {
  const clientUser = await requireClient();

  // Filter ketat hanya milik session.user.clientId (anti-IDOR)
  const [client, invoices] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientUser.clientId },
      select: {
        id: true,
        name: true,
        picName: true,
        projects: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            serviceStatus: true,
            statusReason: true,
            gracePeriodDays: true,
          },
        },
      },
    }),
    prisma.invoice.findMany({
      where: {
        clientId: clientUser.clientId,
        status: { not: "DRAFT" },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        invoiceNo: true,
        status: true,
        issueDate: true,
        dueDate: true,
        totalAmount: true,
        project: { select: { name: true } },
      },
    }),
  ]);

  const now = new Date();
  const unpaidInvoices = invoices.filter((i) => i.status === "UNPAID");
  const waitingInvoices = invoices.filter(
    (i) => i.status === "WAITING_VERIFICATION",
  );

  const totalUnpaidAmount = unpaidInvoices.reduce(
    (sum, i) => sum + decimalToNumber(i.totalAmount),
    0,
  );
  const nearestDueInvoice = unpaidInvoices[0] ?? null;

  const recentInvoices = [...invoices]
    .sort((a, b) => b.issueDate.getTime() - a.issueDate.getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Halo, {client?.name ?? clientUser.name}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau status layanan, tagihan aktif, unggah bukti transfer, dan unduh
          kuitansi pembayaran Anda.
        </p>
      </div>

      {/* Banner Status Layanan per Proyek */}
      {client && client.projects.length > 0 && (
        <div className="space-y-3">
          {client.projects.map((project) => {
            if (project.serviceStatus === "ACTIVE") {
              return (
                <div
                  key={project.id}
                  className="flex flex-col gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#065F46]" />
                    <div>
                      <p className="text-sm font-medium text-[#065F46]">
                        {project.name} — Layanan Aktif
                      </p>
                      <p className="text-xs text-[#065F46]/80">
                        Seluruh sistem dan pemeliharaan berjalan normal.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/portal/layanan"
                    className="text-xs font-medium text-[#065F46] hover:underline"
                  >
                    Detail Layanan
                  </Link>
                </div>
              );
            }

            if (project.serviceStatus === "GRACE_PERIOD") {
              return (
                <div
                  key={project.id}
                  className="flex flex-col gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#92400E]" />
                    <div>
                      <p className="text-sm font-semibold text-[#92400E]">
                        {project.name} — Masa Tenggang ({project.gracePeriodDays}{" "}
                        hari)
                      </p>
                      <p className="mt-0.5 text-xs text-[#92400E]">
                        {project.statusReason ||
                          "Terdapat tagihan yang telah melewati jatuh tempo. Mohon selesaikan pembayaran agar layanan tetap berjalan lancar."}
                      </p>
                    </div>
                  </div>
                  {nearestDueInvoice && (
                    <Link
                      href={`/portal/tagihan/${nearestDueInvoice.id}`}
                      className={cn(
                        buttonVariants({ variant: "default", size: "sm" }),
                        "shrink-0",
                      )}
                    >
                      Bayar Sekarang
                    </Link>
                  )}
                </div>
              );
            }

            return (
              <div
                key={project.id}
                className="flex flex-col gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#9F1239]" />
                  <div>
                    <p className="text-sm font-semibold text-[#9F1239]">
                      {project.name} — Layanan Ditangguhkan Sementara
                    </p>
                    <p className="mt-0.5 text-xs text-[#9F1239]">
                      Alasan:{" "}
                      {project.statusReason ||
                        "Tagihan melewati batas masa tenggang."}
                    </p>
                    <p className="mt-1 text-xs text-[#9F1239]/85">
                      Seluruh data aplikasi Anda tetap aman tersimpan. Layanan
                      akan diaktifkan kembali setelah pembayaran terverifikasi.
                    </p>
                  </div>
                </div>
                {nearestDueInvoice && (
                  <Link
                    href={`/portal/tagihan/${nearestDueInvoice.id}`}
                    className={cn(
                      buttonVariants({ variant: "default", size: "sm" }),
                      "shrink-0",
                    )}
                  >
                    Bayar &amp; Aktifkan
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3 Metrik Ringkas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Total Tagihan Belum Lunas
            </span>
            <ReceiptText className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {formatRupiah(totalUnpaidAmount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {unpaidInvoices.length} tagihan menunggu pembayaran
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Invoice Menunggu Verifikasi
            </span>
            <Clock className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {waitingInvoices.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Bukti transfer sedang diperiksa tim
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium text-slate-600">
              Jatuh Tempo Terdekat
            </span>
            <CalendarClock className="size-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-medium tabular-nums text-slate-900">
              {nearestDueInvoice ? formatDateId(nearestDueInvoice.dueDate) : "—"}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {nearestDueInvoice
                ? nearestDueInvoice.invoiceNo
                : "Tidak ada tagihan jatuh tempo"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daftar Tagihan Terbaru */}
      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tagihan Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              Klik tagihan untuk melihat rincian transfer atau mengunggah bukti
              pembayaran.
            </p>
          </div>
          <Link
            href="/portal/tagihan"
            className="text-xs font-medium text-primary hover:underline"
          >
            Lihat Semua
          </Link>
        </CardHeader>
        <Separator className="bg-slate-200" />

        <div className="overflow-x-auto">
          {recentInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <ReceiptText className="size-5 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                Belum ada tagihan
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seluruh tagihan layanan Anda akan muncul di sini.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-200 hover:bg-slate-50">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    No. Invoice
                  </TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Jatuh Tempo
                  </TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Total
                  </TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentInvoices.map((inv) => {
                  const displayStatus = getDisplayInvoiceStatus(
                    inv.status,
                    inv.dueDate,
                    now,
                  );
                  return (
                    <TableRow
                      key={inv.id}
                      className="border-slate-100 hover:bg-slate-50/70"
                    >
                      <TableCell className="py-3">
                        <Link
                          href={`/portal/tagihan/${inv.id}`}
                          className="font-mono text-xs font-medium text-slate-900 hover:text-primary hover:underline"
                        >
                          {inv.invoiceNo}
                        </Link>
                        {inv.project && (
                          <p className="text-xs text-slate-500">
                            {inv.project.name}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-600">
                        {formatDateId(inv.dueDate)}
                      </TableCell>
                      <TableCell className="py-3">
                        <InvoiceStatusBadge status={displayStatus} />
                      </TableCell>
                      <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                        {formatRupiah(decimalToNumber(inv.totalAmount))}
                      </TableCell>
                      <TableCell className="py-3 text-right">
                        {inv.status === "UNPAID" ? (
                          <Link
                            href={`/portal/tagihan/${inv.id}`}
                            className={cn(
                              buttonVariants({ variant: "default", size: "xs" }),
                            )}
                          >
                            Bayar / Unggah Bukti
                          </Link>
                        ) : (
                          <Link
                            href={`/portal/tagihan/${inv.id}`}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            Detail
                          </Link>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function ClientPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
            <Skeleton className="h-28 rounded-lg bg-slate-200" />
          </div>
          <Skeleton className="h-56 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ClientPortalDashboardContent />
    </Suspense>
  );
}
