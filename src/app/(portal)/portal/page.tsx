import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireClient } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Portal Klien",
};

async function ClientPortalContent() {
  const clientUser = await requireClient();

  // Selalu filter ketat berdasarkan session.user.clientId (anti-IDOR)
  const client = await prisma.client.findUnique({
    where: { id: clientUser.clientId },
    select: {
      id: true,
      name: true,
      picName: true,
      projects: {
        select: {
          id: true,
          name: true,
          serviceStatus: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Portal Klien{client ? ` — ${client.name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau status layanan aktif, daftar tagihan, unggah bukti transfer,
          dan kuitansi pembayaran Anda.
        </p>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="pb-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Layanan Terdaftar
          </h2>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          {client && client.projects.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {client.projects.map((project) => (
                <li
                  key={project.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <span className="font-medium text-slate-900">
                    {project.name}
                  </span>
                  <span className="inline-flex items-center rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-xs font-medium text-[#065F46]">
                    {project.serviceStatus === "ACTIVE"
                      ? "Aktif"
                      : project.serviceStatus === "GRACE_PERIOD"
                        ? "Masa Tenggang"
                        : "Ditangguhkan"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Belum ada proyek layanan yang terdaftar untuk akun ini.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ClientPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-56 bg-slate-200" />
          <Skeleton className="h-36 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ClientPortalContent />
    </Suspense>
  );
}
