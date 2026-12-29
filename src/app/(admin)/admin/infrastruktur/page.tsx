import type { Metadata } from "next";
import { Suspense } from "react";
import {
  InfraAssetDialog,
  type ProjectOption,
} from "@/components/admin/infra/infra-asset-dialog";
import {
  InfraAssetTable,
  type InfraAssetRow,
} from "@/components/admin/infra/infra-asset-table";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Infrastruktur",
};

async function InfraContent() {
  await requireAdmin();

  const [assets, projects] = await Promise.all([
    prisma.infraAsset.findMany({
      orderBy: [{ renewalDate: "asc" }, { label: "asc" }],
      include: {
        projectLinks: {
          include: {
            project: {
              select: {
                id: true,
                name: true,
                client: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.project.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        client: { select: { name: true } },
      },
    }),
  ]);

  const projectOptions: ProjectOption[] = projects.map((p) => ({
    id: p.id,
    name: p.name,
    clientName: p.client.name,
  }));

  const rows: InfraAssetRow[] = assets.map((a) => ({
    id: a.id,
    type: a.type,
    provider: a.provider,
    label: a.label,
    hostnameOrDomain: a.hostnameOrDomain,
    costAmount: decimalToNumber(a.costAmount),
    billingCycle: a.billingCycle,
    renewalDate: a.renewalDate.toISOString(),
    credentialRef: a.credentialRef,
    notes: a.notes,
    linkedProjects: a.projectLinks.map((link) => ({
      projectId: link.projectId,
      projectName: link.project.name,
      clientName: link.project.client.name,
      costAllocationPct: link.costAllocationPct,
    })),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Inventaris Infrastruktur
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau aset VPS, domain, storage, modal pokok, alokasi proyek, dan
            jadwal perpanjangan.
          </p>
        </div>

        <InfraAssetDialog mode="create" projectOptions={projectOptions} />
      </div>

      <InfraAssetTable assets={rows} projectOptions={projectOptions} />
    </div>
  );
}

export default function AdminInfraPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <InfraContent />
    </Suspense>
  );
}
