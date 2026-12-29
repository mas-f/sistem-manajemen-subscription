"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ExternalLink, FolderKanban, ReceiptText, Server } from "lucide-react";
import { toast } from "sonner";
import { toggleSubscriptionItemActiveAction } from "@/actions/project";
import {
  PortalAccountsTab,
  type PortalAccountRow,
} from "@/components/admin/clients/portal-accounts-tab";
import { ProjectFormDialog } from "@/components/admin/clients/project-form-dialog";
import { ServiceStatusDialog } from "@/components/admin/clients/service-status-dialog";
import {
  SubscriptionItemDialog,
  type InfraOption,
} from "@/components/admin/clients/subscription-item-dialog";
import {
  getServiceStatusTone,
  StatusBadge,
} from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  BillingCycle,
  InvoiceStatus,
  ServiceStatus,
  SubscriptionCategory,
} from "@/generated/prisma/enums";
import {
  BILLING_CYCLE_LABELS,
  SERVICE_STATUS_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
} from "@/lib/billing-cycle";
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/format";

export interface ClientProjectDetail {
  id: string;
  name: string;
  appUrl: string | null;
  description: string | null;
  serviceStatus: ServiceStatus;
  gracePeriodDays: number;
  statusReason: string | null;
  statusUpdatedAt: string | null;
  initialBuildPrice: number | null;
  handoverDate: string | null;
  linkedInfra: Array<{
    id: string;
    label: string;
    provider: string;
    type: string;
    costAllocationPct: number;
  }>;
  subscriptionItems: Array<{
    id: string;
    category: SubscriptionCategory;
    label: string;
    priceAmount: number;
    costAmount: number;
    billingCycle: BillingCycle;
    nextBillingDate: string;
    isActive: boolean;
    infraAssetLabel: string | null;
  }>;
}

export interface ClientInvoiceSummary {
  id: string;
  invoiceNo: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
}

interface ClientDetailTabsProps {
  clientId: string;
  clientName: string;
  picName: string;
  email: string;
  defaultGracePeriodDays: number;
  projects: ClientProjectDetail[];
  infraOptions: InfraOption[];
  portalAccounts: PortalAccountRow[];
  invoices: ClientInvoiceSummary[];
}

export function ClientDetailTabs({
  clientId,
  clientName,
  picName,
  email,
  defaultGracePeriodDays,
  projects,
  infraOptions,
  portalAccounts,
  invoices,
}: ClientDetailTabsProps) {
  const [isPending, startTransition] = useTransition();

  function handleToggleSubItem(itemId: string, nextActive: boolean) {
    startTransition(async () => {
      const res = await toggleSubscriptionItemActiveAction(itemId, nextActive);
      if (!res.success) {
        toast.error(res.error ?? "Gagal memperbarui status item.");
        return;
      }
      toast.success(
        nextActive
          ? "Item langganan diaktifkan."
          : "Item langganan dinonaktifkan.",
      );
    });
  }

  return (
    <Tabs defaultValue="projects" className="space-y-5">
      <TabsList
        variant="line"
        className="w-full justify-start border-b border-slate-200 pb-0"
      >
        <TabsTrigger
          value="projects"
          className="px-3 pb-2.5 text-sm data-active:text-primary after:bg-primary"
        >
          Proyek &amp; Langganan ({projects.length})
        </TabsTrigger>
        <TabsTrigger
          value="portal"
          className="px-3 pb-2.5 text-sm data-active:text-primary after:bg-primary"
        >
          Akun Portal ({portalAccounts.length})
        </TabsTrigger>
        <TabsTrigger
          value="invoices"
          className="px-3 pb-2.5 text-sm data-active:text-primary after:bg-primary"
        >
          Riwayat Tagihan ({invoices.length})
        </TabsTrigger>
      </TabsList>

      {/* TAB 1: Proyek & Langganan */}
      <TabsContent value="projects" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Proyek &amp; Item Langganan
            </h2>
            <p className="text-xs text-slate-500">
              Kelola status layanan manual, aset infrastruktur terhubung, serta
              margin modal vs harga jual per item.
            </p>
          </div>
          <ProjectFormDialog
            clientId={clientId}
            clientName={clientName}
            defaultGracePeriodDays={defaultGracePeriodDays}
          />
        </div>

        {projects.length === 0 ? (
          <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FolderKanban className="size-5 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                Belum ada proyek untuk klien ini
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tambahkan proyek aplikasi untuk mulai mencatat langganan VPS,
                domain, dan status layanan.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {projects.map((project) => (
              <Card
                key={project.id}
                className="bg-white border border-slate-200 rounded-lg shadow-none"
              >
                <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {project.name}
                      </h3>
                      <StatusBadge
                        tone={getServiceStatusTone(project.serviceStatus)}
                        label={SERVICE_STATUS_LABELS[project.serviceStatus]}
                        withDot
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {project.appUrl && (
                        <a
                          href={project.appUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                        >
                          <span>{project.appUrl}</span>
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                      <span>
                        Masa tenggang:{" "}
                        <strong className="font-mono tabular-nums text-slate-700">
                          {project.gracePeriodDays} hari
                        </strong>
                      </span>
                      <span>
                        Build awal:{" "}
                        <strong className="font-mono tabular-nums text-slate-700">
                          {formatRupiah(project.initialBuildPrice)}
                        </strong>
                      </span>
                      {project.handoverDate && (
                        <span>
                          Serah terima:{" "}
                          <strong className="font-mono tabular-nums text-slate-700">
                            {formatDateId(project.handoverDate)}
                          </strong>
                        </span>
                      )}
                    </div>

                    {project.statusReason && (
                      <p className="mt-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                        <span className="font-medium text-slate-700">
                          Catatan status:
                        </span>{" "}
                        {project.statusReason}
                        {project.statusUpdatedAt && (
                          <span className="ml-2 font-mono text-[11px] text-slate-400">
                            ({formatDateTimeId(project.statusUpdatedAt)})
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ServiceStatusDialog
                      projectId={project.id}
                      projectName={project.name}
                      currentStatus={project.serviceStatus}
                    />
                    <SubscriptionItemDialog
                      projectId={project.id}
                      projectName={project.name}
                      infraOptions={infraOptions}
                    />
                  </div>
                </CardHeader>

                {project.linkedInfra.length > 0 && (
                  <>
                    <Separator className="bg-slate-200" />
                    <div className="flex flex-wrap items-center gap-2 bg-slate-50/70 px-5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                        <Server className="size-3.5" />
                        <span>Aset Terhubung:</span>
                      </span>
                      {project.linkedInfra.map((asset) => (
                        <span
                          key={asset.id}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700"
                        >
                          <span className="font-medium">{asset.label}</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            ({asset.costAllocationPct}%)
                          </span>
                        </span>
                      ))}
                    </div>
                  </>
                )}

                <Separator className="bg-slate-200" />

                <div className="overflow-x-auto">
                  {project.subscriptionItems.length === 0 ? (
                    <div className="px-5 py-6 text-center text-xs text-slate-500">
                      Belum ada item langganan berulang pada proyek ini.
                    </div>
                  ) : (
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow className="border-slate-200 hover:bg-slate-50">
                          <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Item Langganan
                          </TableHead>
                          <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Siklus &amp; Tagih
                          </TableHead>
                          <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Modal
                          </TableHead>
                          <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Harga Jual
                          </TableHead>
                          <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Margin Kotor
                          </TableHead>
                          <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                            Status
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {project.subscriptionItems.map((item) => {
                          const margin = item.priceAmount - item.costAmount;
                          return (
                            <TableRow
                              key={item.id}
                              className="border-slate-100 hover:bg-slate-50/70"
                            >
                              <TableCell className="py-3">
                                <p className="font-medium text-slate-900">
                                  {item.label}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {SUBSCRIPTION_CATEGORY_LABELS[item.category]}
                                  {item.infraAssetLabel
                                    ? ` · ${item.infraAssetLabel}`
                                    : ""}
                                </p>
                              </TableCell>
                              <TableCell className="py-3">
                                <p className="text-xs text-slate-700">
                                  {BILLING_CYCLE_LABELS[item.billingCycle]}
                                </p>
                                <p className="font-mono text-xs tabular-nums text-slate-500">
                                  {formatDateId(item.nextBillingDate)}
                                </p>
                              </TableCell>
                              <TableCell className="py-3 text-right font-mono text-[13px] tabular-nums text-slate-600">
                                {formatRupiah(item.costAmount)}
                              </TableCell>
                              <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                                {formatRupiah(item.priceAmount)}
                              </TableCell>
                              <TableCell
                                className={`py-3 text-right font-mono text-[13px] font-medium tabular-nums ${
                                  margin < 0
                                    ? "text-[#9F1239]"
                                    : "text-[#065F46]"
                                }`}
                              >
                                {formatRupiah(margin)}
                              </TableCell>
                              <TableCell className="py-3 text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="xs"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleToggleSubItem(item.id, !item.isActive)
                                  }
                                >
                                  <StatusBadge
                                    tone={item.isActive ? "positive" : "neutral"}
                                    label={item.isActive ? "Aktif" : "Nonaktif"}
                                  />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      {/* TAB 2: Akun Portal */}
      <TabsContent value="portal">
        <PortalAccountsTab
          clientId={clientId}
          clientName={clientName}
          defaultPicName={picName}
          defaultEmail={email}
          accounts={portalAccounts}
        />
      </TabsContent>

      {/* TAB 3: Riwayat Tagihan (Stub Fase 2 -> Penuh di Fase 3) */}
      <TabsContent value="invoices" className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Riwayat Tagihan
          </h2>
          <p className="text-xs text-slate-500">
            Daftar invoice yang pernah diterbitkan untuk klien ini. Modul
            penerbitan &amp; verifikasi tagihan akan dilengkapi pada Fase 3.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          {invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <ReceiptText className="size-5 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                Belum ada riwayat tagihan
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Invoice bulanan, tahunan, maupun add-on klien akan muncul di
                sini.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-200 hover:bg-slate-50">
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    No. Invoice
                  </TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Tanggal Terbit
                  </TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Jatuh Tempo
                  </TableHead>
                  <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Total
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow
                    key={inv.id}
                    className="border-slate-100 hover:bg-slate-50/70"
                  >
                    <TableCell className="py-3 font-mono text-xs font-medium text-slate-900">
                      <Link
                        href={`/admin/tagihan/${inv.id}`}
                        className="hover:text-primary hover:underline"
                      >
                        {inv.invoiceNo}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-600">
                      {formatDateId(inv.issueDate)}
                    </TableCell>
                    <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-600">
                      {formatDateId(inv.dueDate)}
                    </TableCell>
                    <TableCell className="py-3">
                      <StatusBadge
                        tone={
                          inv.status === "PAID"
                            ? "positive"
                            : inv.status === "WAITING_VERIFICATION"
                              ? "warning"
                              : inv.status === "UNPAID"
                                ? "critical"
                                : "neutral"
                        }
                        label={inv.status}
                      />
                    </TableCell>
                    <TableCell className="py-3 text-right font-mono text-[13px] font-medium tabular-nums text-slate-900">
                      {formatRupiah(inv.totalAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}
