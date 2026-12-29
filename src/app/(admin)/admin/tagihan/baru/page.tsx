import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import {
  InvoiceBuilderForm,
  type BuilderClientOption,
} from "@/components/admin/invoices/invoice-builder-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Buat Tagihan Baru",
};

async function NewInvoiceContent() {
  await requireAdmin();

  const [clients, settings] = await Promise.all([
    prisma.client.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        projects: {
          orderBy: { name: "asc" },
          include: {
            subscriptionItems: {
              where: { isActive: true },
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: {
        defaultTaxEnabled: true,
        defaultTaxRatePercent: true,
      },
    }),
  ]);

  const clientOptions: BuilderClientOption[] = clients.map((c) => ({
    id: c.id,
    name: c.name,
    projects: c.projects.map((p) => ({
      id: p.id,
      name: p.name,
      subscriptionItems: p.subscriptionItems.map((s) => ({
        id: s.id,
        category: s.category,
        label: s.label,
        priceAmount: decimalToNumber(s.priceAmount),
        costAmount: decimalToNumber(s.costAmount),
        billingCycle: s.billingCycle,
        nextBillingDate: s.nextBillingDate.toISOString(),
      })),
    })),
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/admin/tagihan"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali ke Daftar Tagihan</span>
        </Link>

        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Buat Tagihan Baru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Terbitkan invoice dari item langganan aktif, tagihan add-on fitur
            baru, atau gabungan keduanya.
          </p>
        </div>
      </div>

      <InvoiceBuilderForm
        clients={clientOptions}
        defaultTaxEnabled={settings?.defaultTaxEnabled ?? false}
        defaultTaxRatePercent={decimalToNumber(
          settings?.defaultTaxRatePercent,
          0,
        )}
      />
    </div>
  );
}

export default function AdminNewInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52 bg-slate-200" />
          <Skeleton className="h-96 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <NewInvoiceContent />
    </Suspense>
  );
}
