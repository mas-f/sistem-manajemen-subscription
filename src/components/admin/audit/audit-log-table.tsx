"use client";

import { useMemo, useState } from "react";
import { ClipboardList } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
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
import { formatDateTimeId } from "@/lib/format";

export interface AuditLogRow {
  id: string;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  reason: string | null;
  createdAt: string;
}

interface AuditLogTableProps {
  logs: AuditLogRow[];
}

export function AuditLogTable({ logs }: AuditLogTableProps) {
  const [entityFilter, setEntityFilter] = useState<string>("ALL");
  const [actionFilter, setActionFilter] = useState<string>("ALL");

  const entityOptions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entityType))).sort(),
    [logs],
  );
  const actionOptions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs],
  );

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      if (entityFilter !== "ALL" && log.entityType !== entityFilter) {
        return false;
      }
      if (actionFilter !== "ALL" && log.action !== actionFilter) {
        return false;
      }
      return true;
    });
  }, [logs, entityFilter, actionFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={entityFilter}
          onValueChange={(v) => setEntityFilter(v ?? "ALL")}
        >
          <SelectTrigger className="w-full rounded-md border-slate-200 bg-white sm:w-[200px]">
            <SelectValue placeholder="Filter entitas" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Entitas</SelectItem>
            {entityOptions.map((et) => (
              <SelectItem key={et} value={et}>
                {et}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={actionFilter}
          onValueChange={(v) => setActionFilter(v ?? "ALL")}
        >
          <SelectTrigger className="w-full rounded-md border-slate-200 bg-white sm:w-[280px]">
            <SelectValue placeholder="Filter aksi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Aksi</SelectItem>
            {actionOptions.map((act) => (
              <SelectItem key={act} value={act}>
                {act}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ClipboardList className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Belum ada catatan audit
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Aktivitas perubahan klien, status layanan, aset, dan akun portal
              akan tercatat otomatis di sini.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-200 hover:bg-slate-50">
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Waktu (WIB)
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aktor
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Entitas &amp; Aksi
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Ringkasan Perubahan
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Alasan
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((log) => (
                <TableRow
                  key={log.id}
                  className="border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-3 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600">
                    {formatDateTimeId(log.createdAt)}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs text-slate-700">
                    {log.actorLabel}
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone="neutral" label={log.entityType} />
                      <span className="font-mono text-xs font-medium text-slate-900">
                        {log.action}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="py-3 max-w-[340px] text-xs text-slate-600">
                    {log.summary || "—"}
                  </TableCell>
                  <TableCell className="py-3 max-w-[260px] text-xs text-slate-700">
                    {log.reason || "—"}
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
