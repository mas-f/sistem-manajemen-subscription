import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { InvoiceDetailActions } from "@/components/admin/invoices/invoice-detail-actions";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
import {
  PaymentVerificationCard,
  type AdminProofItem,
} from "@/components/admin/invoices/payment-verification-card";
import {
  NotificationLogTable,
  type NotificationLogRow,
} from "@/components/admin/notifications/notification-log-table";
import { WhatsappActionButton } from "@/components/admin/notifications/whatsapp-action-button";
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
import { requireAdmin } from "@/lib/auth-guard";
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/format";
import { getDisplayInvoiceStatus } from "@/lib/invoice-calc";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Detail Tagihan",
};

async function InvoiceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin();

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: {
        select: { id: true, name: true, picName: true, email: true, whatsapp: true },
      },
      project: { select: { id: true, name: true, serviceStatus: true } },
      lineItems: { orderBy: { createdAt: "asc" } },
      paymentProofs: { orderBy: { createdAt: "desc" } },
      notificationLogs: { orderBy: { sentAt: "desc" }, take: 20 },
      verifiedBy: { select: { name: true, email: true } },
    },
  });

  if (!invoice) {
    notFound();
  }

  const displayStatus = getDisplayInvoiceStatus(invoice.status, invoice.dueDate);
  const subtotal = decimalToNumber(invoice.subtotalAmount);
  const taxRate = decimalToNumber(invoice.taxRatePercent);
  const taxAmount = decimalToNumber(invoice.taxAmount);
  const totalAmount = decimalToNumber(invoice.totalAmount);
  const totalCost = decimalToNumber(invoice.totalCostAmount);
  const paymentFee = decimalToNumber(invoice.paymentFeeAmount);
  const grossMargin = subtotal - totalCost - paymentFee;

  const proofItems: AdminProofItem[] = invoice.paymentProofs.map((p) => ({
    id: p.id,
    transferAmount: decimalToNumber(p.transferAmount),
    senderBank: p.senderBank,
    senderName: p.senderName,
    transferDate: p.transferDate.toISOString(),
    fileName: p.fileName,
    mimeType: p.mimeType,
    notes: p.notes,
    status: p.status,
    rejectionReason: p.rejectionReason,
    createdAt: p.createdAt.toISOString(),
  }));

  const notificationRows: NotificationLogRow[] = invoice.notificationLogs.map(
    (log) => ({
      id: log.id,
      invoiceId: log.invoiceId,
      invoiceNo: invoice.invoiceNo,
      clientName: invoice.client.name,
      channel: log.channel,
      templateType: log.templateType,
      recipient: log.recipient,
      subject: log.subject,
      status: log.status,
      errorMessage: log.errorMessage,
      sentAt: log.sentAt.toISOString(),
    }),
  );

  const defaultWaTemplate =
    invoice.status === "PAID"
      ? "PAYMENT_APPROVED"
      : displayStatus === "OVERDUE"
        ? "GRACE_PERIOD"
        : "INVOICE_ISSUED";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/admin/tagihan"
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
              <Link
                href={`/admin/klien/${invoice.client.id}`}
                className="font-medium text-primary hover:underline"
              >
                {invoice.client.name}
              </Link>
              {invoice.project ? ` · ${invoice.project.name}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {invoice.status !== "DRAFT" && invoice.status !== "VOID" && (
              <WhatsappActionButton
                invoiceId={invoice.id}
                templateType={defaultWaTemplate}
              />
            )}
            <InvoiceDetailActions
              invoiceId={invoice.id}
              invoiceNo={invoice.invoiceNo}
              status={invoice.status}
            />
          </div>
        </div>
      </div>

      {invoice.voidReason && (
        <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]">
          <span className="font-semibold">Alasan Pembatalan (Void):</span>{" "}
          {invoice.voidReason}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Rincian Item & Verifikasi Pembayaran */}
        <div className="space-y-6 lg:col-span-2">
          <PaymentVerificationCard
            invoiceId={invoice.id}
            invoiceNo={invoice.invoiceNo}
            invoiceStatus={invoice.status}
            projectServiceStatus={invoice.project?.serviceStatus ?? null}
            proofs={proofItems}
          />

          <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
            <CardHeader className="pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Rincian Item Tagihan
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
                      Modal
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Subtotal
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
                      <TableCell className="py-3 text-right font-mono text-xs tabular-nums text-slate-500">
                        {formatRupiah(decimalToNumber(item.costSnapshotAmount))}
                      </TableCell>
                      <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                        {formatRupiah(decimalToNumber(item.lineTotal))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>

          {invoice.notes && (
            <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
              <CardHeader className="pb-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Catatan Tagihan
                </h2>
              </CardHeader>
              <CardContent className="text-sm text-slate-600">
                {invoice.notes}
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Notifikasi Tagihan
            </h2>
            <NotificationLogTable logs={notificationRows} compact />
          </div>
        </div>

        {/* Ringkasan Keuangan & Internal Margin */}
        <div className="space-y-4">
          <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
            <CardHeader className="pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Ringkasan Pembayaran
              </h2>
            </CardHeader>
            <Separator className="bg-slate-200" />
            <CardContent className="space-y-3 pt-4 text-sm">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Tanggal Terbit</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(invoice.issueDate)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Jatuh Tempo</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(invoice.dueDate)}
                </span>
              </div>
              {invoice.paidAt && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tanggal Lunas</span>
                  <span className="font-mono tabular-nums text-[#065F46]">
                    {formatDateTimeId(invoice.paidAt)}
                  </span>
                </div>
              )}

              <Separator className="bg-slate-200" />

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
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>Total Tagihan</span>
                <span className="font-mono text-base tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Kartu Internal Modal & Margin */}
          <Card className="bg-slate-50 border border-slate-200 rounded-lg shadow-none">
            <CardHeader className="pb-2">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Internal Tim — Tidak terlihat klien
              </p>
              <h2 className="text-sm font-semibold text-slate-900">
                Modal &amp; Margin Bersih
              </h2>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal (Non-PPN)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Total Modal Snapshot</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(totalCost)}
                </span>
              </div>
              {paymentFee > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Biaya Transfer / Gateway</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(paymentFee)}
                  </span>
                </div>
              )}
              <Separator className="bg-slate-200" />
              <div className="flex items-center justify-between pt-1 text-sm font-semibold">
                <span className="text-slate-900">Margin Kotor</span>
                <span
                  className={`font-mono tabular-nums ${
                    grossMargin < 0 ? "text-[#9F1239]" : "text-[#065F46]"
                  }`}
                >
                  {formatRupiah(grossMargin)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminInvoiceDetailPage({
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
      <InvoiceDetailContent params={params} />
    </Suspense>
  );
}
