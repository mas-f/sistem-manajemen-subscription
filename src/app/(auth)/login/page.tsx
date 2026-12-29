import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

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

      <LoginForm />
    </div>
  );
}
