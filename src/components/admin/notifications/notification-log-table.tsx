"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Bell, Mail, MessageCircle, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { resendFailedNotificationAction } from "@/actions/notification";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  NotificationChannel,
  NotificationStatus,
  NotificationTemplateType,
} from "@/generated/prisma/enums";
import { formatDateTimeId } from "@/lib/format";

export interface NotificationLogRow {
  id: string;
  invoiceId: string | null;
  invoiceNo: string | null;
  clientName: string;
  channel: NotificationChannel;
  templateType: NotificationTemplateType;
  recipient: string;
  subject: string | null;
  status: NotificationStatus;
  errorMessage: string | null;
  sentAt: string;
}

const TEMPLATE_LABELS: Record<NotificationTemplateType, string> = {
  INVOICE_ISSUED: "Invoice Terbit",
  REMINDER_H14: "Pengingat H-14",
  REMINDER_H7: "Pengingat H-7",
  REMINDER_H3: "Pengingat H-3",
  GRACE_PERIOD: "Masa Tenggang",
  SUSPENDED: "Ditangguhkan",
  PAYMENT_APPROVED: "Kuitansi Lunas",
  PAYMENT_REJECTED: "Bukti Ditolak",
  INTERNAL_RENEWAL: "Internal Renewal",
};

interface NotificationLogTableProps {
  logs: NotificationLogRow[];
  compact?: boolean;
}

export function NotificationLogTable({
  logs,
  compact = false,
}: NotificationLogTableProps) {
  const [isPending, startTransition] = useTransition();

  function handleResend(logId: string) {
    startTransition(async () => {
      const res = await resendFailedNotificationAction(logId);
      if (!res.success) {
        toast.error(res.error ?? "Gagal mengirim ulang email.");
        return;
      }
      toast.success("Email berhasil dikirim ulang.");
    });
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <Bell className="size-5 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            Belum ada riwayat notifikasi
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pengiriman email otomatis dan tautan WhatsApp yang dibuka akan
            tercatat di sini.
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
                Kanal &amp; Tipe
              </TableHead>
              {!compact && (
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Klien / Invoice
                </TableHead>
              )}
              <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Penerima &amp; Subjek
              </TableHead>
              <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Status
              </TableHead>
              <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Aksi
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow
                key={log.id}
                className="border-slate-100 hover:bg-slate-50/70"
              >
                <TableCell className="py-3 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600">
                  {formatDateTimeId(log.sentAt)}
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-900">
                    {log.channel === "EMAIL" ? (
                      <Mail className="size-3.5 text-slate-500" />
                    ) : (
                      <MessageCircle className="size-3.5 text-[#0F766E]" />
                    )}
                    <span>
                      {log.channel === "EMAIL" ? "Email" : "WhatsApp"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {TEMPLATE_LABELS[log.templateType]}
                  </p>
                </TableCell>
                {!compact && (
                  <TableCell className="py-3">
                    <p className="text-xs font-medium text-slate-900">
                      {log.clientName}
                    </p>
                    {log.invoiceId && log.invoiceNo ? (
                      <Link
                        href={`/admin/tagihan/${log.invoiceId}`}
                        className="font-mono text-[11px] text-primary hover:underline"
                      >
                        {log.invoiceNo}
                      </Link>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </TableCell>
                )}
                <TableCell className="py-3 max-w-[280px]">
                  <p className="truncate font-mono text-xs text-slate-700">
                    {log.recipient}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {log.subject || "—"}
                  </p>
                  {log.errorMessage && (
                    <p className="mt-0.5 text-[11px] text-[#9F1239]">
                      {log.errorMessage}
                    </p>
                  )}
                </TableCell>
                <TableCell className="py-3">
                  <StatusBadge
                    tone={
                      log.status === "SENT"
                        ? "positive"
                        : log.status === "FAILED"
                          ? "critical"
                          : "neutral"
                    }
                    label={
                      log.status === "SENT"
                        ? "Terkirim"
                        : log.status === "FAILED"
                          ? "Gagal"
                          : "Tautan Dibuat"
                    }
                    withDot
                  />
                </TableCell>
                <TableCell className="py-3 text-right">
                  {log.channel === "EMAIL" &&
                  log.status === "FAILED" &&
                  log.invoiceId &&
                  log.templateType !== "INTERNAL_RENEWAL" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isPending}
                      onClick={() => handleResend(log.id)}
                    >
                      <RotateCw className="size-3" />
                      <span>Kirim Ulang</span>
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
