"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, Power, RotateCcw, Shield } from "lucide-react";
import { toast } from "sonner";
import {
  resetClientAccountPasswordAction,
  toggleClientAccountActiveAction,
} from "@/actions/client-account";
import { CreateClientAccountDialog } from "@/components/admin/create-client-account-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTimeId } from "@/lib/format";

export interface PortalAccountRow {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface PortalAccountsTabProps {
  clientId: string;
  clientName: string;
  defaultPicName: string;
  defaultEmail: string;
  accounts: PortalAccountRow[];
}

export function PortalAccountsTab({
  clientId,
  clientName,
  defaultPicName,
  defaultEmail,
  accounts,
}: PortalAccountsTabProps) {
  const [isPending, startTransition] = useTransition();
  const [resetResult, setResetResult] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  function handleResetPassword(userId: string) {
    startTransition(async () => {
      const res = await resetClientAccountPasswordAction(userId);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setCopied(false);
      setResetResult({
        email: res.email,
        temporaryPassword: res.temporaryPassword,
      });
      toast.success("Kata sandi sementara baru berhasil dibuat.");
    });
  }

  function handleToggleActive(userId: string, nextActive: boolean) {
    startTransition(async () => {
      const res = await toggleClientAccountActiveAction(userId, nextActive);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        nextActive
          ? "Akun portal klien diaktifkan kembali."
          : "Akun portal klien dinonaktifkan.",
      );
    });
  }

  async function handleCopyReset() {
    if (!resetResult) return;
    const text = `Reset Kata Sandi Portal Klien KelolaHub (${clientName})\nEmail: ${resetResult.email}\nKata Sandi Sementara: ${resetResult.temporaryPassword}\nCatatan: Anda wajib mengganti kata sandi setelah login.`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Kredensial disalin ke clipboard.");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Akun Portal Klien
          </h2>
          <p className="text-xs text-slate-500">
            Kelola akun login klien untuk melihat status layanan dan tagihan.
            Semua aksi dicatat di Log Audit.
          </p>
        </div>

        <CreateClientAccountDialog
          clientId={clientId}
          clientName={clientName}
          defaultName={defaultPicName}
          defaultEmail={defaultEmail}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Shield className="size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              Belum ada akun portal klien
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Buat akun portal agar PIC dapat masuk, melihat tagihan, dan
              mengunggah bukti transfer.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-slate-200 hover:bg-slate-50">
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Nama &amp; Email
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Status Akun
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Keamanan Sandi
                </TableHead>
                <TableHead className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Login Terakhir
                </TableHead>
                <TableHead className="text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc) => (
                <TableRow
                  key={acc.id}
                  className="border-slate-100 hover:bg-slate-50/70"
                >
                  <TableCell className="py-3">
                    <p className="font-medium text-slate-900">{acc.name}</p>
                    <p className="font-mono text-xs text-slate-500">{acc.email}</p>
                  </TableCell>
                  <TableCell className="py-3">
                    <StatusBadge
                      tone={acc.isActive ? "positive" : "neutral"}
                      label={acc.isActive ? "Aktif" : "Nonaktif"}
                      withDot
                    />
                  </TableCell>
                  <TableCell className="py-3">
                    {acc.mustChangePassword ? (
                      <StatusBadge
                        tone="warning"
                        label="Wajib Ganti Sandi"
                      />
                    ) : (
                      <StatusBadge tone="neutral" label="Sandi Pribadi" />
                    )}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs tabular-nums text-slate-600">
                    {formatDateTimeId(acc.lastLoginAt)}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isPending}
                        onClick={() => handleResetPassword(acc.id)}
                      >
                        <RotateCcw className="size-3" />
                        <span>Reset Sandi</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isPending}
                        onClick={() => handleToggleActive(acc.id, !acc.isActive)}
                      >
                        <Power className="size-3" />
                        <span>{acc.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Modal Kata Sandi Sementara Hasil Reset (1x Tampil) */}
      <Dialog
        open={Boolean(resetResult)}
        onOpenChange={(open) => {
          if (!open) setResetResult(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px] rounded-lg border border-slate-200 bg-white shadow-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <KeyRound className="size-4 text-primary" />
              <span>Kata Sandi Sementara Baru</span>
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Kata sandi sementara ini hanya ditampilkan satu kali. Klien akan
              diarahkan ke halaman ganti sandi saat login berikutnya.
            </DialogDescription>
          </DialogHeader>

          {resetResult && (
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Email Login
                </p>
                <p className="mt-0.5 font-mono text-sm text-slate-900">
                  {resetResult.email}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Kata Sandi Sementara
                </p>
                <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-slate-900">
                  {resetResult.temporaryPassword}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="outline" onClick={handleCopyReset}>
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
            <Button type="button" onClick={() => setResetResult(null)}>
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
