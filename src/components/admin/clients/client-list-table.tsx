"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import {
  getServiceStatusTone,
  StatusBadge,
} from "@/components/shared/status-badge";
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
import { SERVICE_STATUS_LABELS } from "@/lib/billing-cycle";
import { formatRupiah } from "@/lib/format";
import type { ServiceStatus } from "@/generated/prisma/enums";

export interface ClientListRow {
  id: string;
  name: string;
  picName: string;
  whatsapp: string;
  email: string;
  isActive: boolean;
  projectCount: number;
  worstServiceStatus: ServiceStatus | null;
  normalizedMonthlyRecurring: number;
}

interface ClientListTableProps {
  clients: ClientListRow[];
}

export function ClientListTable({ clients }: ClientListTableProps) {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (activeFilter === "active" && !c.isActive) return false;
      if (activeFilter === "inactive" && c.isActive) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.picName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.whatsapp.includes(q)
      );
    });
  }, [clients, query, activeFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama usaha, PIC, atau email..."
            className="rounded-md border-slate-200 bg-white pl-8"
          />
        </div>

        <Select
          value={activeFilter}
          onValueChange={(val) => {
            if (val === "all" || val === "active" || val === "inactive") {
              setActiveFilter(val);
            }
          }}
        >
          <SelectTrigger className="w-full rounded-md border-slate-200 bg-white sm:w-[180px]">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Klien</SelectItem>
            <SelectItem value="active">Hanya Aktif</SelectItem>
            <SelectItem value="inactive">Nonaktif</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Building2 className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Tidak ada klien yang cocok
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah kata kunci pencarian atau tambahkan klien baru.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-200 hover:bg-slate-50">
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Klien &amp; PIC
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Kontak
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Status Layanan
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Proyek
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Estimasi / Bln
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((client) => (
                <TableRow
                  key={client.id}
                  className="border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-3">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/klien/${client.id}`}
                        className="font-medium text-slate-900 hover:text-primary transition-colors"
                      >
                        {client.name}
                      </Link>
                      {!client.isActive && (
                        <StatusBadge tone="neutral" label="Nonaktif" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{client.picName}</p>
                  </TableCell>
                  <TableCell className="py-3">
                    <p className="text-[13px] text-slate-700">{client.email}</p>
                    <p className="font-mono text-xs tabular-nums text-slate-500">
                      {client.whatsapp}
                    </p>
                  </TableCell>
                  <TableCell className="py-3">
                    {client.worstServiceStatus ? (
                      <StatusBadge
                        tone={getServiceStatusTone(client.worstServiceStatus)}
                        label={SERVICE_STATUS_LABELS[client.worstServiceStatus]}
                        withDot
                      />
                    ) : (
                      <StatusBadge tone="neutral" label="Belum Ada Proyek" />
                    )}
                  </TableCell>
                  <TableCell className="py-3 text-right font-mono text-[13px] tabular-nums text-slate-700">
                    {client.projectCount}
                  </TableCell>
                  <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                    {formatRupiah(client.normalizedMonthlyRecurring)}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <Link
                      href={`/admin/klien/${client.id}`}
                      className="text-xs font-medium text-primary hover:text-primary-hover hover:underline"
                    >
                      Detail
                    </Link>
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
