import type { Metadata } from "next";
import { Suspense } from "react";
import { ReceiptText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Tagihan & Verifikasi",
};

async function BillingPlaceholderContent() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Tagihan &amp; Verifikasi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Penerbitan invoice berulang/add-on, verifikasi bukti transfer manual,
          dan kuitansi PDF akan dilengkapi pada Fase 3–4.
        </p>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <ReceiptText className="size-5 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            Modul Penagihan Siap Dikembangkan
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Data klien, proyek, aset infrastruktur, dan item langganan dari Fase
            2 sudah terhubung untuk pembuatan invoice di Fase 3.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-52 bg-slate-200" />
          <Skeleton className="h-44 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <BillingPlaceholderContent />
    </Suspense>
  );
}
