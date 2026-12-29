import type { Metadata } from "next";
import { Suspense } from "react";
import {
  NotificationLogTable,
  type NotificationLogRow,
} from "@/components/admin/notifications/notification-log-table";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Log Notifikasi",
};

async function NotificationLogsContent() {
  await requireAdmin();

  const logs = await prisma.notificationLog.findMany({
    orderBy: { sentAt: "desc" },
    take: 200,
    include: {
      client: { select: { name: true } },
      invoice: { select: { invoiceNo: true } },
    },
  });

  const rows: NotificationLogRow[] = logs.map((l) => ({
    id: l.id,
    invoiceId: l.invoiceId,
    invoiceNo: l.invoice?.invoiceNo ?? null,
    clientName: l.client.name,
    channel: l.channel,
    templateType: l.templateType,
    recipient: l.recipient,
    subject: l.subject,
    status: l.status,
    errorMessage: l.errorMessage,
    sentAt: l.sentAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Log Notifikasi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Riwayat pengiriman email otomatis dan tautan WhatsApp pengingat
          tagihan. Email yang gagal dapat dikirim ulang dari sini.
        </p>
      </div>

      <NotificationLogTable logs={rows} />
    </div>
  );
}

export default function AdminNotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-44 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <NotificationLogsContent />
    </Suspense>
  );
}
