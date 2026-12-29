import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Ringkasan Admin",
};

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Ringkasan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kerangka panel admin KelolaHub siap dikembangkan pada fase berikutnya.
        </p>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-2">
          <h2 className="text-sm font-semibold text-slate-900">Status Fondasi</h2>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Modul klien, langganan, tagihan, dan maintenance akan ditambahkan sesuai
          tahapan berikutnya.
        </CardContent>
      </Card>
    </div>
  );
}
