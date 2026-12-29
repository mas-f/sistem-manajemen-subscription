import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <div className="w-full max-w-[400px] space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali</span>
        </Link>
        <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
          <span
            className="inline-block size-2 rounded-full bg-primary"
            aria-hidden="true"
          />
          <span>KelolaHub</span>
        </span>
      </div>

      <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
        <CardHeader className="space-y-1 pb-4">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Masuk Akun
          </h1>
          <p className="text-sm text-slate-600">
            Gunakan email dan kata sandi yang terdaftar pada KelolaHub.
          </p>
        </CardHeader>

        <Separator className="bg-slate-200" />

        <CardContent className="space-y-4 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-medium text-slate-700">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="nama@perusahaan.co.id"
              disabled
              className="rounded-md border-slate-200"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-xs font-medium text-slate-700">
              Kata Sandi
            </Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              disabled
              className="rounded-md border-slate-200"
            />
          </div>
          <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Autentikasi akan diaktifkan pada fase berikutnya.
          </p>
        </CardContent>

        <CardFooter className="border-t border-slate-200 bg-slate-50/60 pt-4">
          <Button type="button" disabled className="w-full">
            Masuk
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
