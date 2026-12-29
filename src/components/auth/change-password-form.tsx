"use client";

import { useActionState } from "react";
import { changePasswordAction, type ActionState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const initialState: ActionState = {};

interface ChangePasswordFormProps {
  userEmail: string;
  isMandatory: boolean;
}

export function ChangePasswordForm({
  userEmail,
  isMandatory,
}: ChangePasswordFormProps) {
  const [state, formAction, isPending] = useActionState(
    changePasswordAction,
    initialState,
  );

  return (
    <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
      <CardHeader className="space-y-1 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Ganti Kata Sandi
        </h1>
        <p className="text-sm text-slate-600">
          {isMandatory
            ? "Demi keamanan akun, ganti kata sandi sementara sebelum melanjutkan."
            : "Perbarui kata sandi akun Anda secara berkala."}
        </p>
        <p className="font-mono text-xs text-slate-500">{userEmail}</p>
      </CardHeader>

      <Separator className="bg-slate-200" />

      <form action={formAction}>
        <CardContent className="space-y-4 py-5">
          <div className="space-y-1.5">
            <Label
              htmlFor="currentPassword"
              className="text-xs font-medium text-slate-700"
            >
              Kata Sandi Saat Ini
            </Label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Masukkan kata sandi saat ini"
              className="rounded-md border-slate-200 bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="newPassword"
              className="text-xs font-medium text-slate-700"
            >
              Kata Sandi Baru
            </Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              className="rounded-md border-slate-200 bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="confirmPassword"
              className="text-xs font-medium text-slate-700"
            >
              Konfirmasi Kata Sandi Baru
            </Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Ulangi kata sandi baru"
              className="rounded-md border-slate-200 bg-white"
            />
          </div>

          {state.error && (
            <p
              role="alert"
              className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#9F1239]"
            >
              {state.error}
            </p>
          )}
        </CardContent>

        <CardFooter className="border-t border-slate-200 bg-slate-50/60 pt-4">
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
