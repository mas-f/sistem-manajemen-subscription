import Link from "next/link";
import { ArrowRight, Building2, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="h-14 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900"
          >
            <span
              className="inline-block size-2 rounded-full bg-primary"
              aria-hidden="true"
            />
            <span>KelolaHub</span>
          </Link>

          <Link
            href="/login"
            className="text-sm font-medium text-primary hover:text-primary-hover transition-colors"
          >
            Masuk
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <Card className="w-full max-w-[480px] bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="space-y-1.5 pb-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Billing &amp; Infrastructure Console
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Masuk ke KelolaHub
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Sistem manajemen penagihan langganan, pemeliharaan infrastruktur,
              dan portal klien terpusat.
            </p>
          </CardHeader>

          <Separator className="bg-slate-200" />

          <CardContent className="space-y-4 py-5">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Zona Waktu
                </p>
                <p className="mt-1 font-mono text-xs font-medium tabular-nums text-slate-900">
                  Asia/Jakarta (WIB)
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Mata Uang
                </p>
                <p className="mt-1 font-mono text-xs font-medium tabular-nums text-slate-900">
                  IDR (Rp)
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-[13px] text-slate-600">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 shrink-0 text-slate-500" />
                <span>Panel internal admin untuk tagihan &amp; verifikasi pembayaran</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Building2 className="size-4 shrink-0 text-slate-500" />
                <span>Portal klien mandiri untuk status layanan &amp; kuitansi</span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-2.5 border-t border-slate-200 bg-slate-50/60 pt-4 sm:flex-row">
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "w-full sm:flex-1",
              )}
            >
              <span>Masuk ke Sistem</span>
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/portal"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full sm:flex-1",
              )}
            >
              <span>Portal Klien</span>
            </Link>
          </CardFooter>
        </Card>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>KelolaHub</span>
          <span className="font-mono tabular-nums">v0.1.0</span>
        </div>
      </footer>
    </div>
  );
}
