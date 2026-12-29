import type { Metadata } from "next";
import { Suspense } from "react";
import { logoutAction } from "@/actions/auth";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Ganti Kata Sandi",
};

async function ChangePasswordContent() {
  const user = await requireSession({ allowMustChangePassword: true });

  return (
    <div className="w-full max-w-[420px] space-y-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
          <span
            className="inline-block size-2 rounded-full bg-primary"
            aria-hidden="true"
          />
          <span>KelolaHub</span>
        </span>

        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm">
            Keluar
          </Button>
        </form>
      </div>

      <ChangePasswordForm
        userEmail={user.email}
        isMandatory={user.mustChangePassword}
      />
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-[420px] space-y-4">
          <Skeleton className="h-6 w-32 bg-slate-200" />
          <Skeleton className="h-[360px] w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ChangePasswordContent />
    </Suspense>
  );
}
