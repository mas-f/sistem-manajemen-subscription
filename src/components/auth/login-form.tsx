"use client";

import { useActionState } from "react";
import { loginAction, type ActionState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const initialState: ActionState = {};

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  return (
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

      <form action={formAction}>
        <CardContent className="space-y-4 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-medium text-slate-700">
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="nama@perusahaan.co.id"
              className="rounded-md border-slate-200 bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="password"
              className="text-xs font-medium text-slate-700"
            >
              Kata Sandi
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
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

        <CardFooter className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/60 pt-4">
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? "Memverifikasi..." : "Masuk"}
          </Button>
          <p className="text-center text-xs text-slate-500">
            Akses akun klien dikelola langsung oleh administrator KelolaHub.
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
