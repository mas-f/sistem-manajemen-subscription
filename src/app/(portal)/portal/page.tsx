import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Portal Klien",
};

export default function ClientPortalPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Portal Klien
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kerangka portal klien untuk melihat status layanan, tagihan, unggah bukti
          transfer, dan kuitansi PDF.
        </p>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-2">
          <h2 className="text-sm font-semibold text-slate-900">Status Layanan</h2>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Belum ada data layanan yang terhubung pada tahap fondasi.
        </CardContent>
      </Card>
    </div>
  );
}
