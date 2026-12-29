import type { Metadata } from "next";
import { Suspense } from "react";
import { AppSettingsForm } from "@/components/admin/app-settings-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Pengaturan Aplikasi",
};

async function AppSettingsContent() {
  await requireAdmin();

  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });

  const initialValues = {
    businessName: settings?.businessName ?? "KelolaHub Studio",
    businessAddress: settings?.businessAddress ?? "",
    businessEmail: settings?.businessEmail ?? "",
    businessWhatsapp: settings?.businessWhatsapp ?? "",
    bankName: settings?.bankName ?? "",
    bankAccountNumber: settings?.bankAccountNumber ?? "",
    bankAccountHolder: settings?.bankAccountHolder ?? "",
    isPkp: settings?.isPkp ?? false,
    defaultTaxEnabled: settings?.defaultTaxEnabled ?? false,
    defaultTaxRatePercent: decimalToNumber(settings?.defaultTaxRatePercent, 0),
    defaultGracePeriodDays: settings?.defaultGracePeriodDays ?? 5,
    autoInvoiceDaysBefore: settings?.autoInvoiceDaysBefore ?? 14,
    invoicePrefix: settings?.invoicePrefix ?? "INV",
  };

  return <AppSettingsForm initialValues={initialValues} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-lg bg-slate-200" />
            <Skeleton className="h-72 rounded-lg bg-slate-200" />
          </div>
        </div>
      }
    >
      <AppSettingsContent />
    </Suspense>
  );
}
