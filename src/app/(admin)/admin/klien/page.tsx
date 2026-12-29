import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientFormDialog } from "@/components/admin/clients/client-form-dialog";
import {
  ClientListTable,
  type ClientListRow,
} from "@/components/admin/clients/client-list-table";
import { Skeleton } from "@/components/ui/skeleton";
import type { ServiceStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth-guard";
import { normalizeToMonthly } from "@/lib/billing-cycle";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Klien & Proyek",
};

const STATUS_SEVERITY: Record<ServiceStatus, number> = {
  ACTIVE: 1,
  GRACE_PERIOD: 2,
  SUSPENDED: 3,
};

async function ClientsContent() {
  await requireAdmin();

  const clients = await prisma.client.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: {
      projects: {
        select: {
          id: true,
          serviceStatus: true,
          subscriptionItems: {
            where: { isActive: true },
            select: {
              priceAmount: true,
              billingCycle: true,
            },
          },
        },
      },
    },
  });

  const rows: ClientListRow[] = clients.map((client) => {
    let worstServiceStatus: ServiceStatus | null = null;
    let normalizedMonthlyRecurring = 0;

    for (const project of client.projects) {
      if (
        !worstServiceStatus ||
        STATUS_SEVERITY[project.serviceStatus] >
          STATUS_SEVERITY[worstServiceStatus]
      ) {
        worstServiceStatus = project.serviceStatus;
      }

      for (const item of project.subscriptionItems) {
        normalizedMonthlyRecurring += normalizeToMonthly(
          decimalToNumber(item.priceAmount),
          item.billingCycle,
        );
      }
    }

    return {
      id: client.id,
      name: client.name,
      picName: client.picName,
      whatsapp: client.whatsapp,
      email: client.email,
      isActive: client.isActive,
      projectCount: client.projects.length,
      worstServiceStatus,
      normalizedMonthlyRecurring,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Klien &amp; Proyek
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola data klien, proyek aplikasi, item langganan berulang, dan
            akun portal klien.
          </p>
        </div>

        <ClientFormDialog mode="create" />
      </div>

      <ClientListTable clients={rows} />
    </div>
  );
}

export default function AdminClientsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ClientsContent />
    </Suspense>
  );
}
