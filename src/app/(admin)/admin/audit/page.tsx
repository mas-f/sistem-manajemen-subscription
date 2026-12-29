import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AuditLogTable,
  type AuditLogRow,
} from "@/components/admin/audit/audit-log-table";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Log Audit",
};

function summarizeJsonDiff(
  beforeJson: unknown,
  afterJson: unknown,
): string {
  const formatObj = (val: unknown): string => {
    if (!val || typeof val !== "object" || Array.isArray(val)) return "";
    const entries = Object.entries(val as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${String(v)}`);
    return entries.join(", ");
  };

  const beforeText = formatObj(beforeJson);
  const afterText = formatObj(afterJson);

  if (beforeText && afterText) {
    return `Sebelum (${beforeText}) → Sesudah (${afterText})`;
  }
  return afterText || beforeText || "—";
}

async function AuditLogContent() {
  await requireAdmin();

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const rows: AuditLogRow[] = logs.map((log) => ({
    id: log.id,
    actorLabel: log.actorLabel,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    summary: summarizeJsonDiff(log.beforeJson, log.afterJson),
    reason: log.reason,
    createdAt: log.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Log Audit
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Riwayat kronologis read-only untuk seluruh perubahan data operasional,
          status layanan, dan keamanan akun.
        </p>
      </div>

      <AuditLogTable logs={rows} />
    </div>
  );
}

export default function AdminAuditPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-44 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <AuditLogContent />
    </Suspense>
  );
}
