import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Printer, ReceiptText } from "lucide-react";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
import { buttonVariants } from "@/components/ui/button";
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
  title: "Daftar Tagihan",
};

async function PortalInvoicesContent() {
  const clientUser = await requireClient();

  const invoices = await prisma.invoice.findMany({
    where: {
      clientId: clientUser.clientId,
      status: { not: "DRAFT" },
    },
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      invoiceNo: true,
      status: true,
      issueDate: true,
      dueDate: true,
      totalAmount: true,
      project: { select: { name: true } },
    },
  });

  const now = new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Daftar Tagihan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Seluruh riwayat invoice, status verifikasi pembayaran, dan kuitansi
          resmi Anda.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ReceiptText className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Belum ada tagihan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tagihan yang diterbitkan untuk akun Anda akan tampil di sini.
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
                  Terbit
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
              {invoices.map((inv) => {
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
                      {formatDateId(inv.issueDate)}
                    </TableCell>
                    <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-700">
                      {formatDateId(inv.dueDate)}
                    </TableCell>
                    <TableCell className="py-3">
                      <InvoiceStatusBadge status={displayStatus} />
                    </TableCell>
                    <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                      {formatRupiah(decimalToNumber(inv.totalAmount))}
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2.5">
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
                        {inv.status === "PAID" && (
                          <Link
                            href={`/invoice/${inv.id}/print`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                          >
                            <Printer className="size-3.5" />
                            <span>Kuitansi</span>
                          </Link>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

export default function PortalInvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-44 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <PortalInvoicesContent />
    </Suspense>
  );
}
