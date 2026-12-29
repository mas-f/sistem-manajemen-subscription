"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createInvoiceAction } from "@/actions/invoice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  BillingCycle,
  InvoiceLineItemType,
  SubscriptionCategory,
} from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import {
  calculateInvoiceTotals,
  computeBillingPeriod,
} from "@/lib/invoice-calc";

export interface BuilderClientOption {
  id: string;
  name: string;
  projects: Array<{
    id: string;
    name: string;
    subscriptionItems: Array<{
      id: string;
      category: SubscriptionCategory;
      label: string;
      priceAmount: number;
      costAmount: number;
      billingCycle: BillingCycle;
      nextBillingDate: string;
    }>;
  }>;
}

interface DraftLine {
  uid: string;
  subscriptionItemId: string | null;
  itemType: InvoiceLineItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  costSnapshotAmount: number;
  billingCycle: BillingCycle | null;
  periodStart: string | null;
  periodEnd: string | null;
  billingPeriodKey: string | null;
}

interface InvoiceBuilderFormProps {
  clients: BuilderClientOption[];
  defaultTaxEnabled: boolean;
  defaultTaxRatePercent: number;
}

function mapCategoryToType(cat: SubscriptionCategory): InvoiceLineItemType {
  switch (cat) {
    case "VPS_RECURRING":
      return "VPS_RECURRING";
    case "DOMAIN_RECURRING":
      return "DOMAIN_RECURRING";
    case "BUNDLE_ALL_IN":
      return "BUNDLE_ALL_IN";
    default:
      return "CUSTOM";
  }
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function plusDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function InvoiceBuilderForm({
  clients,
  defaultTaxEnabled,
  defaultTaxRatePercent,
}: InvoiceBuilderFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [clientId, setClientId] = useState<string>(clients[0]?.id ?? "");
  const [projectId, setProjectId] = useState<string>("NONE");
  const [issueDate, setIssueDate] = useState<string>(todayIso);
  const [dueDate, setDueDate] = useState<string>(() => plusDaysIso(14));
  const [taxEnabled, setTaxEnabled] = useState<boolean>(defaultTaxEnabled);
  const [taxRatePercent, setTaxRatePercent] = useState<number>(
    defaultTaxRatePercent,
  );
  const [notes, setNotes] = useState<string>("");
  const [lines, setLines] = useState<DraftLine[]>([]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) ?? null,
    [clients, clientId],
  );

  const availableProjects = selectedClient?.projects ?? [];

  function handleClientChange(nextClientId: string | null) {
    const val = nextClientId ?? "";
    setClientId(val);
    setProjectId("NONE");
    setLines([]);
  }

  function handleLoadFromSubscriptions() {
    if (!selectedClient) return;

    const targetProjects =
      projectId !== "NONE"
        ? availableProjects.filter((p) => p.id === projectId)
        : availableProjects;

    const imported: DraftLine[] = [];
    for (const proj of targetProjects) {
      for (const sub of proj.subscriptionItems) {
        const subDue = new Date(sub.nextBillingDate);
        const period = computeBillingPeriod(subDue, sub.billingCycle);
        imported.push({
          uid: `sub-${sub.id}-${Date.now()}`,
          subscriptionItemId: sub.id,
          itemType: mapCategoryToType(sub.category),
          description: `${sub.label} (${proj.name})`,
          quantity: 1,
          unitPrice: sub.priceAmount,
          costSnapshotAmount: sub.costAmount,
          billingCycle: sub.billingCycle,
          periodStart: period.periodStart.toISOString().slice(0, 10),
          periodEnd: period.periodEnd.toISOString().slice(0, 10),
          billingPeriodKey: period.billingPeriodKey,
        });
      }
    }

    if (imported.length === 0) {
      toast.info("Tidak ada item langganan aktif pada pilihan ini.");
      return;
    }

    setLines((prev) => {
      const existingSubIds = new Set(
        prev.map((l) => l.subscriptionItemId).filter(Boolean),
      );
      const fresh = imported.filter(
        (item) => !existingSubIds.has(item.subscriptionItemId),
      );
      if (fresh.length === 0) {
        toast.info("Semua item langganan aktif sudah masuk ke daftar baris.");
        return prev;
      }
      toast.success(`${fresh.length} item langganan ditambahkan.`);
      return [...prev, ...fresh];
    });
  }

  function handleAddAddonLine() {
    setLines((prev) => [
      ...prev,
      {
        uid: `addon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subscriptionItemId: null,
        itemType: "ADDON_FEATURE",
        description: "",
        quantity: 1,
        unitPrice: 0,
        costSnapshotAmount: 0,
        billingCycle: null,
        periodStart: null,
        periodEnd: null,
        billingPeriodKey: null,
      },
    ]);
  }

  function updateLine(uid: string, patch: Partial<DraftLine>) {
    setLines((prev) =>
      prev.map((line) => (line.uid === uid ? { ...line, ...patch } : line)),
    );
  }

  function removeLine(uid: string) {
    setLines((prev) => prev.filter((line) => line.uid !== uid));
  }

  const totals = useMemo(
    () =>
      calculateInvoiceTotals({
        lines: lines.map((l) => ({
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          costSnapshotAmount: l.costSnapshotAmount,
        })),
        taxEnabled,
        taxRatePercent,
      }),
    [lines, taxEnabled, taxRatePercent],
  );

  function submitInvoice(status: "DRAFT" | "UNPAID") {
    setError(null);

    if (!clientId) {
      setError("Pilih klien terlebih dahulu.");
      return;
    }
    if (lines.length === 0) {
      setError("Tambahkan minimal 1 baris item tagihan.");
      return;
    }

    startTransition(async () => {
      const res = await createInvoiceAction({
        clientId,
        projectId: projectId === "NONE" ? null : projectId,
        status,
        issueDate,
        dueDate,
        taxEnabled,
        taxRatePercent,
        notes,
        lines: lines.map((l) => ({
          subscriptionItemId: l.subscriptionItemId,
          itemType: l.itemType,
          description: l.description,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          costSnapshotAmount: l.costSnapshotAmount,
          billingCycle: l.billingCycle,
          periodStart: l.periodStart,
          periodEnd: l.periodEnd,
          billingPeriodKey: l.billingPeriodKey,
        })),
      });

      if (!res.success) {
        setError(res.error);
        toast.error(res.error);
        return;
      }

      toast.success(
        status === "UNPAID"
          ? `Invoice ${res.invoiceNo} berhasil diterbitkan.`
          : `Draf invoice ${res.invoiceNo} berhasil disimpan.`,
      );
      router.push(`/admin/tagihan/${res.invoiceId}`);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Kolom Kiri (2/3): Header & Baris Item */}
      <div className="space-y-6 lg:col-span-2">
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Informasi Tagihan
            </h2>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Klien
                </Label>
                <Select value={clientId} onValueChange={handleClientChange}>
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue placeholder="Pilih klien" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Proyek (Opsional)
                </Label>
                <Select
                  value={projectId}
                  onValueChange={(v) => setProjectId(v ?? "NONE")}
                >
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue placeholder="Semua proyek klien" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Lintas Proyek / Umum</SelectItem>
                    {availableProjects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-issue" className="text-xs font-medium text-slate-700">
                  Tanggal Terbit
                </Label>
                <Input
                  id="inv-issue"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inv-due" className="text-xs font-medium text-slate-700">
                  Tanggal Jatuh Tempo
                </Label>
                <Input
                  id="inv-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Baris Item Tagihan */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Rincian Item Tagihan
              </h2>
              <p className="text-xs text-slate-500">
                Gabungkan item langganan berulang (VPS/Domain) atau tambahkan
                fitur add-on di luar paket.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLoadFromSubscriptions}
                disabled={!selectedClient}
              >
                <Download className="size-3.5" />
                <span>Ambil dari Langganan Aktif</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddAddonLine}
              >
                <Plus className="size-3.5" />
                <span>Tambah Add-on / Fitur</span>
              </Button>
            </div>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-3 pt-4">
            {lines.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                Belum ada baris item. Klik{" "}
                <strong>Ambil dari Langganan Aktif</strong> atau{" "}
                <strong>Tambah Add-on / Fitur</strong>.
              </div>
            ) : (
              lines.map((line, index) => {
                const lineTotal =
                  Math.max(1, line.quantity) * Math.max(0, line.unitPrice);
                return (
                  <div
                    key={line.uid}
                    className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        Baris #{index + 1}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeLine(line.uid)}
                        aria-label="Hapus baris"
                      >
                        <Trash2 className="size-3.5 text-slate-400" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Deskripsi Item
                        </Label>
                        <Input
                          value={line.description}
                          onChange={(e) =>
                            updateLine(line.uid, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Contoh: Penambahan Modul Laporan Penjualan ERP"
                          className="rounded-md border-slate-200 bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Tipe Baris
                        </Label>
                        <Select
                          value={line.itemType}
                          onValueChange={(val) => {
                            if (
                              val === "VPS_RECURRING" ||
                              val === "DOMAIN_RECURRING" ||
                              val === "BUNDLE_ALL_IN" ||
                              val === "ADDON_FEATURE" ||
                              val === "CUSTOM"
                            ) {
                              updateLine(line.uid, { itemType: val });
                            }
                          }}
                        >
                          <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="VPS_RECURRING">VPS Berulang</SelectItem>
                            <SelectItem value="DOMAIN_RECURRING">Domain</SelectItem>
                            <SelectItem value="BUNDLE_ALL_IN">Paket All-In</SelectItem>
                            <SelectItem value="ADDON_FEATURE">Add-on / Fitur Baru</SelectItem>
                            <SelectItem value="CUSTOM">Lainnya (Custom)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Qty
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(line.uid, {
                              quantity: Math.max(1, Number(e.target.value || 1)),
                            })
                          }
                          className="rounded-md border-slate-200 bg-white text-right font-mono tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Harga Satuan (Rp)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(line.uid, {
                              unitPrice: Math.max(0, Number(e.target.value || 0)),
                            })
                          }
                          className="rounded-md border-slate-200 bg-white text-right font-mono tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Modal Internal (Rp)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          value={line.costSnapshotAmount}
                          onChange={(e) =>
                            updateLine(line.uid, {
                              costSnapshotAmount: Math.max(
                                0,
                                Number(e.target.value || 0),
                              ),
                            })
                          }
                          className="rounded-md border-slate-200 bg-white text-right font-mono tabular-nums"
                        />
                      </div>

                      <div className="space-y-1 text-right">
                        <Label className="text-[11px] font-medium text-slate-600">
                          Subtotal Baris
                        </Label>
                        <p className="flex h-8 items-center justify-end font-mono text-sm font-medium tabular-nums text-slate-900">
                          {formatRupiah(lineTotal)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            <div className="space-y-1.5 pt-2">
              <Label htmlFor="inv-notes" className="text-xs font-medium text-slate-700">
                Catatan Invoice (Opsional — tampil pada dokumen klien)
              </Label>
              <Textarea
                id="inv-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pembayaran maksimal 14 hari sejak tanggal terbit."
                className="rounded-md border-slate-200"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Kolom Kanan (1/3): Toggle PPN & Ringkasan Real-Time */}
      <div className="space-y-4">
        <Card className="sticky top-20 bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Ringkasan Kalkulasi
            </h2>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            {/* Toggle PPN */}
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Label htmlFor="tax-toggle" className="text-xs font-medium text-slate-900">
                    Kenakan PPN
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Default mengikuti pengaturan PKP.
                  </p>
                </div>
                <Switch
                  id="tax-toggle"
                  checked={taxEnabled}
                  onCheckedChange={setTaxEnabled}
                />
              </div>

              {taxEnabled && (
                <div className="space-y-1">
                  <Label htmlFor="tax-rate" className="text-[11px] font-medium text-slate-700">
                    Tarif PPN (%)
                  </Label>
                  <Input
                    id="tax-rate"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    value={taxRatePercent}
                    onChange={(e) =>
                      setTaxRatePercent(
                        e.target.value === "" ? 0 : Number(e.target.value),
                      )
                    }
                    className="rounded-md border-slate-200 bg-white text-right font-mono tabular-nums"
                  />
                </div>
              )}
            </div>

            {/* Rincian Tagihan ke Klien */}
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(totals.subtotalAmount)}
                </span>
              </div>

              {totals.taxEnabled && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>PPN ({totals.taxRatePercent}%)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(totals.taxAmount)}
                  </span>
                </div>
              )}

              <Separator className="bg-slate-200" />

              <div className="flex items-center justify-between pt-1 font-semibold text-slate-900">
                <span>Total Tagihan</span>
                <span className="font-mono text-base tabular-nums">
                  {formatRupiah(totals.totalAmount)}
                </span>
              </div>
            </div>

            {/* Estimasi Modal & Margin (KHUSUS INTERNAL ADMIN) */}
            <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Internal Tim — Tidak terlihat klien
              </p>
              <div className="flex items-center justify-between text-slate-600">
                <span>Estimasi Modal</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(totals.totalCostAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between font-medium">
                <span className="text-slate-700">Estimasi Margin Kotor</span>
                <span
                  className={`font-mono tabular-nums ${
                    totals.estimatedGrossMargin < 0
                      ? "text-[#9F1239]"
                      : "text-[#065F46]"
                  }`}
                >
                  {formatRupiah(totals.estimatedGrossMargin)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Margin dihitung dari Subtotal dikurangi Modal (PPN tidak
                dihitung sebagai pendapatan).
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239]"
              >
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <Button
                type="button"
                disabled={isPending}
                onClick={() => submitInvoice("UNPAID")}
                className="w-full"
              >
                {isPending ? "Menyimpan..." : "Terbitkan Tagihan"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => submitInvoice("DRAFT")}
                className="w-full"
              >
                Simpan sebagai Draf
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
