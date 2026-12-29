import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Mail, MapPin, MessageCircle } from "lucide-react";
import {
  ClientDetailTabs,
  type ClientInvoiceSummary,
  type ClientProjectDetail,
} from "@/components/admin/clients/client-detail-tabs";
import { ClientFormDialog } from "@/components/admin/clients/client-form-dialog";
import type { PortalAccountRow } from "@/components/admin/clients/portal-accounts-tab";
import type { InfraOption } from "@/components/admin/clients/subscription-item-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNullableNumber, decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Detail Klien",
};

async function ClientDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin();

  const [client, settings, infraAssets] = await Promise.all([
    prisma.client.findUnique({
      where: { id },
      include: {
        projects: {
          orderBy: { createdAt: "asc" },
          include: {
            infraLinks: {
              include: {
                infraAsset: {
                  select: {
                    id: true,
                    label: true,
                    provider: true,
                    type: true,
                  },
                },
              },
            },
            subscriptionItems: {
              orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
              include: {
                infraAsset: {
                  select: { label: true },
                },
              },
            },
          },
        },
        users: {
          where: { role: "CLIENT" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            mustChangePassword: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        invoices: {
          orderBy: { issueDate: "desc" },
          take: 20,
          select: {
            id: true,
            invoiceNo: true,
            status: true,
            issueDate: true,
            dueDate: true,
            totalAmount: true,
          },
        },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: { defaultGracePeriodDays: true },
    }),
    prisma.infraAsset.findMany({
      orderBy: { label: "asc" },
      select: {
        id: true,
        label: true,
        provider: true,
        costAmount: true,
        billingCycle: true,
      },
    }),
  ]);

  if (!client) {
    notFound();
  }

  const projects: ClientProjectDetail[] = client.projects.map((p) => ({
    id: p.id,
    name: p.name,
    appUrl: p.appUrl,
    description: p.description,
    serviceStatus: p.serviceStatus,
    gracePeriodDays: p.gracePeriodDays,
    statusReason: p.statusReason,
    statusUpdatedAt: p.statusUpdatedAt?.toISOString() ?? null,
    initialBuildPrice: decimalToNullableNumber(p.initialBuildPrice),
    handoverDate: p.handoverDate?.toISOString() ?? null,
    linkedInfra: p.infraLinks.map((link) => ({
      id: link.infraAsset.id,
      label: link.infraAsset.label,
      provider: link.infraAsset.provider,
      type: link.infraAsset.type,
      costAllocationPct: link.costAllocationPct,
    })),
    subscriptionItems: p.subscriptionItems.map((item) => ({
      id: item.id,
      category: item.category,
      label: item.label,
      priceAmount: decimalToNumber(item.priceAmount),
      costAmount: decimalToNumber(item.costAmount),
      billingCycle: item.billingCycle,
      nextBillingDate: item.nextBillingDate.toISOString(),
      isActive: item.isActive,
      infraAssetLabel: item.infraAsset?.label ?? null,
    })),
  }));

  const infraOptions: InfraOption[] = infraAssets.map((a) => ({
    id: a.id,
    label: a.label,
    provider: a.provider,
    costAmount: decimalToNumber(a.costAmount),
    billingCycle: a.billingCycle,
  }));

  const portalAccounts: PortalAccountRow[] = client.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  }));

  const invoices: ClientInvoiceSummary[] = client.invoices.map((inv) => ({
    id: inv.id,
    invoiceNo: inv.invoiceNo,
    status: inv.status,
    issueDate: inv.issueDate.toISOString(),
    dueDate: inv.dueDate.toISOString(),
    totalAmount: decimalToNumber(inv.totalAmount),
  }));

  const waLink = `https://wa.me/${client.whatsapp}`;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/admin/klien"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali ke Daftar Klien</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {client.name}
              </h1>
              <StatusBadge
                tone={client.isActive ? "positive" : "neutral"}
                label={client.isActive ? "Aktif" : "Nonaktif"}
                withDot
              />
            </div>
            <p className="mt-1 text-sm text-slate-600">PIC: {client.picName}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#0F766E] hover:bg-slate-50 transition-colors"
            >
              <MessageCircle className="size-3.5" />
              <span>WhatsApp</span>
            </a>
            <ClientFormDialog
              mode="edit"
              client={{
                id: client.id,
                name: client.name,
                picName: client.picName,
                whatsapp: client.whatsapp,
                email: client.email,
                address: client.address,
                notes: client.notes,
                isActive: client.isActive,
              }}
            />
          </div>
        </div>
      </div>

      {/* Ringkasan Kontak Klien */}
      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardContent className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Email
              </p>
              <p className="mt-0.5 text-sm text-slate-900">{client.email}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MessageCircle className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                WhatsApp
              </p>
              <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-900">
                {client.whatsapp}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Alamat
              </p>
              <p className="mt-0.5 text-sm text-slate-900">
                {client.address || "—"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <ClientDetailTabs
        clientId={client.id}
        clientName={client.name}
        picName={client.picName}
        email={client.email}
        defaultGracePeriodDays={settings?.defaultGracePeriodDays ?? 5}
        projects={projects}
        infraOptions={infraOptions}
        portalAccounts={portalAccounts}
        invoices={invoices}
      />
    </div>
  );
}

export default function AdminClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <Skeleton className="h-24 w-full rounded-lg bg-slate-200" />
          <Skeleton className="h-64 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ClientDetailContent params={params} />
    </Suspense>
  );
}
