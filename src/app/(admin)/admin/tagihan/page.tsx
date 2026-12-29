import type { Metadata } from "next";
import { Suspense } from "react";
import {
  InvoiceListClient,
  type InvoiceListRow,
} from "@/components/admin/invoices/invoice-list-client";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { getDisplayInvoiceStatus } from "@/lib/invoice-calc";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Tagihan & Verifikasi",
};

async function BillingListContent() {
  await requireAdmin();

  const invoices = await prisma.invoice.findMany({
    orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    include: {
      client: { select: { id: true, name: true } },
      project: { select: { name: true } },
    },
  });

  const now = new Date();
  const rows: InvoiceListRow[] = invoices.map((inv) => ({
    id: inv.id,
    invoiceNo: inv.invoiceNo,
    clientId: inv.clientId,
    clientName: inv.client.name,
    projectName: inv.project?.name ?? null,
    displayStatus: getDisplayInvoiceStatus(inv.status, inv.dueDate, now),
    issueDate: inv.issueDate.toISOString(),
    dueDate: inv.dueDate.toISOString(),
    totalAmount: decimalToNumber(inv.totalAmount),
    taxEnabled: inv.taxEnabled,
  }));

  return <InvoiceListClient invoices={rows} />;
}

export default function AdminBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <BillingListContent />
    </Suspense>
  );
}
