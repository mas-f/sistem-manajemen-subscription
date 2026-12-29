"use client";

import { useMemo, useState, useTransition } from "react";
import { KeyRound, Search, Server, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteInfraAssetAction } from "@/actions/infra";
import {
  InfraAssetDialog,
  type EditableInfraAsset,
  type ProjectOption,
} from "@/components/admin/infra/infra-asset-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BillingCycle, InfraAssetType } from "@/generated/prisma/enums";
import {
  BILLING_CYCLE_LABELS,
  daysUntilDate,
  INFRA_ASSET_TYPE_LABELS,
} from "@/lib/billing-cycle";
import { formatDateId, formatRupiah } from "@/lib/format";

export interface InfraAssetRow {
  id: string;
  type: InfraAssetType;
  provider: string;
  label: string;
  hostnameOrDomain: string;
  costAmount: number;
  billingCycle: BillingCycle;
  renewalDate: string;
  credentialRef: string | null;
  notes: string | null;
  linkedProjects: Array<{
    projectId: string;
    projectName: string;
    clientName: string;
    costAllocationPct: number;
  }>;
}

interface InfraAssetTableProps {
  assets: InfraAssetRow[];
  projectOptions: ProjectOption[];
}

export function InfraAssetTable({
  assets,
  projectOptions,
}: InfraAssetTableProps) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | InfraAssetType>("ALL");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter !== "ALL" && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        a.label.toLowerCase().includes(q) ||
        a.provider.toLowerCase().includes(q) ||
        a.hostnameOrDomain.toLowerCase().includes(q) ||
        a.linkedProjects.some(
          (p) =>
            p.projectName.toLowerCase().includes(q) ||
            p.clientName.toLowerCase().includes(q),
        )
      );
    });
  }, [assets, query, typeFilter]);

  function handleDelete(asset: InfraAssetRow) {
    const confirmed = window.confirm(
      `Hapus aset infrastruktur "${asset.label}"? Tindakan ini akan tercatat di Log Audit.`,
    );
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteInfraAssetAction(asset.id);
      if (!res.success) {
        toast.error(res.error ?? "Gagal menghapus aset.");
        return;
      }
      toast.success("Aset infrastruktur berhasil dihapus.");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari label, provider, domain, proyek..."
            className="rounded-md border-slate-200 bg-white pl-8"
          />
        </div>

        <Select
          value={typeFilter}
          onValueChange={(val) => {
            if (
              val === "ALL" ||
              val === "VPS" ||
              val === "DOMAIN" ||
              val === "STORAGE" ||
              val === "OTHER"
            ) {
              setTypeFilter(val);
            }
          }}
        >
          <SelectTrigger className="w-full rounded-md border-slate-200 bg-white sm:w-[180px]">
            <SelectValue placeholder="Filter tipe aset" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Tipe</SelectItem>
            <SelectItem value="VPS">VPS</SelectItem>
            <SelectItem value="DOMAIN">Domain</SelectItem>
            <SelectItem value="STORAGE">Storage</SelectItem>
            <SelectItem value="OTHER">Lainnya</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Server className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Belum ada aset infrastruktur
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tambahkan VPS, domain, atau storage untuk memantau modal pokok dan
              jadwal perpanjangan.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-200 hover:bg-slate-50">
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aset &amp; Hostname
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Tipe &amp; Provider
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Proyek Terhubung
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Perpanjangan
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Modal Pokok
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((asset) => {
                const daysLeft = daysUntilDate(asset.renewalDate);
                const editableAsset: EditableInfraAsset = {
                  id: asset.id,
                  type: asset.type,
                  provider: asset.provider,
                  label: asset.label,
                  hostnameOrDomain: asset.hostnameOrDomain,
                  costAmount: asset.costAmount,
                  billingCycle: asset.billingCycle,
                  renewalDate: asset.renewalDate.slice(0, 10),
                  credentialRef: asset.credentialRef,
                  notes: asset.notes,
                  projectLinks: asset.linkedProjects.map((p) => ({
                    projectId: p.projectId,
                    costAllocationPct: p.costAllocationPct,
                  })),
                };

                return (
                  <TableRow
                    key={asset.id}
                    className="border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-3">
                      <p className="font-medium text-slate-900">{asset.label}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {asset.hostnameOrDomain}
                      </p>
                      {asset.credentialRef && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <KeyRound className="size-3 text-slate-400" />
                          <span>{asset.credentialRef}</span>
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      <StatusBadge
                        tone="neutral"
                        label={INFRA_ASSET_TYPE_LABELS[asset.type]}
                      />
                      <p className="mt-1 text-xs text-slate-600">
                        {asset.provider}
                      </p>
                    </TableCell>
                    <TableCell className="py-3">
                      {asset.linkedProjects.length === 0 ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {asset.linkedProjects.map((p) => (
                            <span
                              key={p.projectId}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              <span>{p.projectName}</span>
                              <span className="font-mono text-slate-400">
                                {p.costAllocationPct}%
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      <p className="font-mono text-xs tabular-nums text-slate-900">
                        {formatDateId(asset.renewalDate)}
                      </p>
                      <div className="mt-1">
                        {daysLeft < 0 ? (
                          <StatusBadge tone="critical" label="Lewat Jadwal" />
                        ) : daysLeft <= 14 ? (
                          <StatusBadge
                            tone="warning"
                            label={`Segera Perpanjang (${daysLeft}h)`}
                          />
                        ) : (
                          <span className="font-mono text-[11px] tabular-nums text-slate-500">
                            {daysLeft} hari lagi
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <p className="font-mono text-[13px] font-medium tabular-nums text-slate-900">
                        {formatRupiah(asset.costAmount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {BILLING_CYCLE_LABELS[asset.billingCycle]}
                      </p>
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <InfraAssetDialog
                          mode="edit"
                          asset={editableAsset}
                          projectOptions={projectOptions}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          disabled={isPending}
                          onClick={() => handleDelete(asset)}
                          aria-label={`Hapus ${asset.label}`}
                        >
                          <Trash2 className="size-3 text-slate-500" />
                        </Button>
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
