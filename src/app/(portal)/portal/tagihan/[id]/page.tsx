import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Printer,
} from "lucide-react";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
import { CopyValueButton } from "@/components/portal/copy-value-button";
import { UploadProofForm } from "@/components/portal/upload-proof-form";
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
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/format";
import { getDisplayInvoiceStatus } from "@/lib/invoice-calc";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Detail Tagihan",
};

async function PortalInvoiceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const clientUser = await requireClient();

  // Anti-IDOR ketat + select eksplisit tanpa kolom modal/fee internal
  const [invoice, settings] = await Promise.all([
    prisma.invoice.findFirst({
      where: {
        id,
        clientId: clientUser.clientId,
        status: { not: "DRAFT" },
      },
      select: {
        id: true,
        invoiceNo: true,
        status: true,
        issueDate: true,
        dueDate: true,
        paidAt: true,
        subtotalAmount: true,
        taxEnabled: true,
        taxRatePercent: true,
        taxAmount: true,
        totalAmount: true,
        notes: true,
        project: { select: { name: true } },
        lineItems: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            description: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
            periodStart: true,
            periodEnd: true,
          },
        },
        paymentProofs: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            transferAmount: true,
            senderBank: true,
            senderName: true,
            transferDate: true,
            fileName: true,
            mimeType: true,
            status: true,
            rejectionReason: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: {
        bankName: true,
        bankAccountNumber: true,
        bankAccountHolder: true,
      },
    }),
  ]);

  if (!invoice) {
    notFound();
  }

  const displayStatus = getDisplayInvoiceStatus(invoice.status, invoice.dueDate);
  const subtotal = decimalToNumber(invoice.subtotalAmount);
  const taxRate = decimalToNumber(invoice.taxRatePercent);
  const taxAmount = decimalToNumber(invoice.taxAmount);
  const totalAmount = decimalToNumber(invoice.totalAmount);

  const latestProof = invoice.paymentProofs[0] ?? null;
  const latestRejectedProof =
    invoice.status === "UNPAID" && latestProof?.status === "REJECTED"
      ? latestProof
      : null;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/portal/tagihan"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali ke Daftar Tagihan</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-slate-900">
                {invoice.invoiceNo}
              </h1>
              <InvoiceStatusBadge status={displayStatus} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {invoice.project?.name || "Tagihan Layanan KelolaHub"}
            </p>
          </div>

          <Link
            href={`/invoice/${invoice.id}/print`}
            target="_blank"
            className={cn(
              buttonVariants({
                variant: invoice.status === "PAID" ? "default" : "outline",
                size: "sm",
              }),
            )}
          >
            <Printer className="size-4" />
            <span>
              {invoice.status === "PAID"
                ? "Lihat / Unduh Kuitansi PDF"
                : "Cetak Invoice PDF"}
            </span>
          </Link>
        </div>
      </div>

      {/* Notifikasi jika bukti sebelumnya ditolak */}
      {latestRejectedProof && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">
              Bukti transfer sebelumnya perlu diperbaiki
            </p>
            <p className="mt-0.5">
              Alasan: {latestRejectedProof.rejectionReason || "Bukti tidak sesuai."}
            </p>
            <p className="mt-1">
              Silakan unggah ulang bukti transfer yang benar di formulir bawah.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Kiri (2/3): Rincian Item & Status Pembayaran */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
            <CardHeader className="pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Rincian Tagihan
              </h2>
            </CardHeader>
            <Separator className="bg-slate-200" />
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow className="border-slate-200 hover:bg-slate-50">
                    <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Deskripsi
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Qty
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Harga Satuan
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Jumlah
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.lineItems.map((item) => (
                    <TableRow
                      key={item.id}
                      className="border-slate-100 hover:bg-slate-50/70"
                    >
                      <TableCell className="py-3">
                        <p className="font-medium text-slate-900">
                          {item.description}
                        </p>
                        {item.periodStart && item.periodEnd && (
                          <p className="font-mono text-[11px] tabular-nums text-slate-500">
                            Periode: {formatDateId(item.periodStart)} –{" "}
                            {formatDateId(item.periodEnd)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {formatRupiah(decimalToNumber(item.unitPrice))}
                      </TableCell>
                      <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                        {formatRupiah(decimalToNumber(item.lineTotal))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Separator className="bg-slate-200" />
            <CardContent className="space-y-2 py-4 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {invoice.taxEnabled && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>PPN ({taxRate}%)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(taxAmount)}
                  </span>
                </div>
              )}
              <Separator className="bg-slate-200" />
              <div className="flex items-center justify-between pt-1 font-semibold text-slate-900">
                <span>Total Tagihan</span>
                <span className="font-mono text-base tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Form Unggah Bukti Transfer (saat UNPAID) */}
          {invoice.status === "UNPAID" && (
            <UploadProofForm
              invoiceId={invoice.id}
              defaultTransferAmount={totalAmount}
            />
          )}

          {/* Status Menunggu Verifikasi */}
          {invoice.status === "WAITING_VERIFICATION" && latestProof && (
            <Card className="bg-white border border-[#FDE68A] rounded-lg shadow-none">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2 text-[#92400E]">
                  <Clock className="size-4" />
                  <h2 className="text-sm font-semibold">
                    Bukti transfer sedang diperiksa tim
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Kami telah menerima bukti transfer Anda dan akan segera
                  melakukan verifikasi.
                </p>
              </CardHeader>
              <Separator className="bg-slate-200" />
              <CardContent className="space-y-2.5 pt-4 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">Nominal: </span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {formatRupiah(decimalToNumber(latestProof.transferAmount))}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tanggal Transfer: </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatDateId(latestProof.transferDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Pengirim: </span>
                    <span className="font-medium text-slate-900">
                      {latestProof.senderName} ({latestProof.senderBank})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Diunggah: </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatDateTimeId(latestProof.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <a
                    href={`/api/payments/proof/${latestProof.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Lihat File Bukti ({latestProof.fileName})</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Status Lunas */}
          {invoice.status === "PAID" && (
            <Card className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg shadow-none">
              <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#065F46]" />
                  <div>
                    <p className="text-sm font-semibold text-[#065F46]">
                      Pembayaran Terverifikasi (Lunas)
                    </p>
                    <p className="text-xs text-[#065F46]/85">
                      Dikonfirmasi pada{" "}
                      <span className="font-mono tabular-nums">
                        {formatDateTimeId(invoice.paidAt)}
                      </span>
                      .
                    </p>
                  </div>
                </div>
                <Link
                  href={`/invoice/${invoice.id}/print`}
                  target="_blank"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  <Printer className="size-3.5" />
                  <span>Unduh Kuitansi PDF</span>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Kanan (1/3): Info Tanggal & Instruksi Rekening Bank */}
        <div className="space-y-4">
          <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
            <CardHeader className="pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Informasi Tagihan
              </h2>
            </CardHeader>
            <Separator className="bg-slate-200" />
            <CardContent className="space-y-2.5 pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tanggal Terbit</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(invoice.issueDate)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Jatuh Tempo</span>
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {formatDateId(invoice.dueDate)}
                </span>
              </div>
            </CardContent>
          </Card>

          {invoice.status !== "PAID" && invoice.status !== "VOID" && (
            <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
              <CardHeader className="pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Instruksi Transfer Bank
                </h2>
                <p className="text-xs text-slate-500">
                  Transfer tepat sesuai nominal agar verifikasi lebih cepat.
                </p>
              </CardHeader>
              <Separator className="bg-slate-200" />
              <CardContent className="space-y-3 pt-4 text-xs">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Bank Tujuan
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {settings?.bankName || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Nomor Rekening
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {settings?.bankAccountNumber || "—"}
                    </span>
                    {settings?.bankAccountNumber && (
                      <CopyValueButton
                        value={settings.bankAccountNumber}
                        toastMessage="Nomor rekening disalin."
                      />
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Atas Nama
                  </p>
                  <p className="mt-0.5 text-sm text-slate-900">
                    {settings?.bankAccountHolder || "—"}
                  </p>
                </div>

                <Separator className="bg-slate-200" />

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">
                    Nominal Transfer Tepat
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
                      {formatRupiah(totalAmount)}
                    </span>
                    <CopyValueButton
                      value={String(totalAmount)}
                      toastMessage="Nominal tagihan disalin."
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PortalInvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52 bg-slate-200" />
          <Skeleton className="h-72 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <PortalInvoiceDetailContent params={params} />
    </Suspense>
  );
}
