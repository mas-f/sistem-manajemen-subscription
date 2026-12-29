"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Printer, ReceiptText, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { runBillingCheckNowAction } from "@/actions/invoice";
import { InvoiceStatusBadge } from "@/components/admin/invoices/invoice-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DisplayInvoiceStatus } from "@/lib/invoice-calc";
import { formatDateId, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface InvoiceListRow {
  id: string;
  invoiceNo: string;
  clientId: string;
  clientName: string;
  projectName: string | null;
  displayStatus: DisplayInvoiceStatus;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  taxEnabled: boolean;
}

type FilterKey = "ALL" | DisplayInvoiceStatus;

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "WAITING_VERIFICATION", label: "Menunggu Verifikasi" },
  { key: "UNPAID", label: "Belum Bayar" },
  { key: "OVERDUE", label: "Jatuh Tempo" },
  { key: "PAID", label: "Lunas" },
  { key: "DRAFT", label: "Draf" },
  { key: "VOID", label: "Dibatalkan" },
];

export function InvoiceListClient({ invoices }: { invoices: InvoiceListRow[] }) {
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [query, setQuery] = useState("");
  const [isRunningCron, startCronTransition] = useTransition();

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      ALL: invoices.length,
      WAITING_VERIFICATION: 0,
      UNPAID: 0,
      OVERDUE: 0,
      PAID: 0,
      DRAFT: 0,
      VOID: 0,
    };
    for (const inv of invoices) {
      map[inv.displayStatus] += 1;
    }
    return map;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filter !== "ALL" && inv.displayStatus !== filter) return false;
      if (!q) return true;
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        (inv.projectName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [invoices, filter, query]);

  function handleRunBillingCheck() {
    startCronTransition(async () => {
      const res = await runBillingCheckNowAction();
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      const { createdInvoices, skippedDuplicates, overdueCount } = res.result;
      toast.success(
        `Cek tagihan selesai: ${createdInvoices.length} invoice baru terbit, ${skippedDuplicates} duplikat dilewati, ${overdueCount} jatuh tempo.`,
      );
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Tagihan &amp; Verifikasi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Terbitkan invoice langganan berulang, tagihan add-on, pantau jatuh
            tempo, dan cetak dokumen A4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleRunBillingCheck}
            disabled={isRunningCron}
          >
            <RefreshCw
              className={cn("size-4", isRunningCron && "animate-spin")}
            />
            <span>
              {isRunningCron
                ? "Memeriksa..."
                : "Jalankan Cek Tagihan Sekarang"}
            </span>
          </Button>
          <Link
            href="/admin/tagihan/baru"
            className={cn(buttonVariants({ variant: "default" }))}
          >
            <Plus className="size-4" />
            <span>Buat Tagihan</span>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary-soft-border bg-primary-soft text-primary-soft-text"
                  : "border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.2 font-mono text-[11px] tabular-nums",
                  tab.key === "WAITING_VERIFICATION" && counts[tab.key] > 0
                    ? "border border-[#FDE68A] bg-[#FFFBEB] font-semibold text-[#92400E]"
                    : "opacity-75",
                )}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nomor invoice, klien, atau proyek..."
          className="rounded-md border-slate-200 bg-white pl-8"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ReceiptText className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Tidak ada tagihan ditemukan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Buat tagihan baru atau jalankan pengecekan tagihan otomatis untuk
              item langganan yang mendekati jatuh tempo.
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
                  Klien &amp; Proyek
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
                  Total Tagihan
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-3 font-mono text-xs font-medium text-slate-900">
                    <Link
                      href={`/admin/tagihan/${inv.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {inv.invoiceNo}
                    </Link>
                  </TableCell>
                  <TableCell className="py-3">
                    <Link
                      href={`/admin/klien/${inv.clientId}`}
                      className="font-medium text-slate-900 hover:text-primary"
                    >
                      {inv.clientName}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {inv.projectName || "Lintas proyek"}
                    </p>
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-600">
                    {formatDateId(inv.issueDate)}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-700">
                    {formatDateId(inv.dueDate)}
                  </TableCell>
                  <TableCell className="py-3">
                    <InvoiceStatusBadge status={inv.displayStatus} />
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <p className="font-mono text-[13px] font-medium tabular-nums text-slate-900">
                      {formatRupiah(inv.totalAmount)}
                    </p>
                    {inv.taxEnabled && (
                      <p className="text-[11px] text-slate-500">Termasuk PPN</p>
                    )}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-3">
                      <Link
                        href={`/admin/tagihan/${inv.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Detail
                      </Link>
                      <Link
                        href={`/invoice/${inv.id}/print`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <Printer className="size-3.5" />
                        <span>PDF</span>
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
