"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createClientPortalAccount } from "@/actions/client-account";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CreateClientAccountDialogProps {
  clientId: string;
  clientName: string;
  defaultName?: string;
  defaultEmail?: string;
}

export function CreateClientAccountDialog({
  clientId,
  clientName,
  defaultName = "",
  defaultEmail = "",
}: CreateClientAccountDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setCreatedCredentials(null);
      setCopied(false);
      setName(defaultName);
      setEmail(defaultEmail);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createClientPortalAccount({
        clientId,
        name,
        email,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      setCreatedCredentials({
        email: result.account.email,
        temporaryPassword: result.temporaryPassword,
      });
      toast.success("Akun portal klien berhasil dibuat.");
    });
  }

  async function handleCopy() {
    if (!createdCredentials) return;
    const text = `Portal Klien KelolaHub (${clientName})\nEmail: ${createdCredentials.email}\nKata Sandi Sementara: ${createdCredentials.temporaryPassword}\nCatatan: Anda akan diminta mengganti kata sandi saat login pertama kali.`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Kredensial disalin ke clipboard.");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <UserPlus className="size-4" />
            <span>Buat Akun Portal</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[440px] rounded-lg border border-slate-200 bg-white shadow-sm">
        {createdCredentials ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <KeyRound className="size-4 text-primary" />
                <span>Kredensial Portal Klien</span>
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-600">
                Kata sandi sementara ini hanya ditampilkan satu kali. Segera
                salin dan kirimkan ke PIC {clientName}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Email Login
                </p>
                <p className="mt-0.5 font-mono text-sm text-slate-900">
                  {createdCredentials.email}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Kata Sandi Sementara
                </p>
                <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-slate-900">
                  {createdCredentials.temporaryPassword}
                </p>
              </div>
            </div>

            <p className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              Klien wajib mengganti kata sandi saat pertama kali masuk ke portal.
            </p>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button type="button" variant="outline" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="size-4 text-[#065F46]" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4" />
                    <span>Salin Kredensial</span>
                  </>
                )}
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Selesai
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-slate-900">
                Buat Akun Portal Klien
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-600">
                Buat akun login portal untuk <strong>{clientName}</strong>. Kata
                sandi sementara acak akan dibuat otomatis.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="portal-name" className="text-xs font-medium text-slate-700">
                  Nama Pengguna / PIC
                </Label>
                <Input
                  id="portal-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="portal-email" className="text-xs font-medium text-slate-700">
                  Email Login
                </Label>
                <Input
                  id="portal-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pic@klien.co.id"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>

              {error && (
                <p className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239]">
                  {error}
                </p>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Membuat..." : "Buat Akun"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
