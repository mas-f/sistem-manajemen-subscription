"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Ban, Printer, Send } from "lucide-react";
import { toast } from "sonner";
import { issueInvoiceAction, voidInvoiceAction } from "@/actions/invoice";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { InvoiceStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

interface InvoiceDetailActionsProps {
  invoiceId: string;
  invoiceNo: string;
  status: InvoiceStatus;
}

export function InvoiceDetailActions({
  invoiceId,
  invoiceNo,
  status,
}: InvoiceDetailActionsProps) {
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleIssue() {
    startTransition(async () => {
      const res = await issueInvoiceAction(invoiceId);
      if (!res.success) {
        toast.error(res.error ?? "Gagal menerbitkan invoice.");
        return;
      }
      toast.success(`Invoice ${invoiceNo} berhasil diterbitkan.`);
    });
  }

  function handleVoidSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await voidInvoiceAction({ invoiceId, voidReason });
      if (!res.success) {
        setError(res.error ?? "Gagal membatalkan invoice.");
        return;
      }
      toast.success(`Invoice ${invoiceNo} telah dibatalkan (Void).`);
      setVoidOpen(false);
    });
  }

  const canVoid = status !== "PAID" && status !== "VOID";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/invoice/${invoiceId}/print`}
        target="_blank"
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
      >
        <Printer className="size-3.5" />
        <span>Cetak / Simpan PDF</span>
      </Link>

      {canVoid && (
        <Dialog
          open={voidOpen}
          onOpenChange={(open) => {
            setVoidOpen(open);
            if (open) {
              setVoidReason("");
              setError(null);
            }
          }}
        >
          <DialogTrigger
            render={
              <Button variant="outline" size="sm" className="text-[#9F1239]">
                <Ban className="size-3.5" />
                <span>Batalkan / Void</span>
              </Button>
            }
          />

          <DialogContent className="sm:max-w-[440px] rounded-lg border border-slate-200 bg-white shadow-sm">
            <form onSubmit={handleVoidSubmit} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-semibold text-slate-900">
                  Batalkan Invoice {invoiceNo}
                </DialogTitle>
                <DialogDescription className="text-sm text-slate-600">
                  Invoice yang dibatalkan tidak dapat diaktifkan kembali. Alasan
                  pembatalan wajib diisi untuk Log Audit.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-1.5">
                <Label htmlFor="void-reason" className="text-xs font-medium text-slate-700">
                  Alasan Pembatalan <span className="text-[#9F1239]">*</span>
                </Label>
                <Textarea
                  id="void-reason"
                  rows={3}
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  required
                  minLength={5}
                  placeholder="Contoh: Salah nominal item add-on, diterbitkan ulang pada invoice baru"
                  className="rounded-md border-slate-200"
                />
              </div>

              {error && (
                <p className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239]">
                  {error}
                </p>
              )}

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVoidOpen(false)}
                  disabled={isPending}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={isPending}
                >
                  {isPending ? "Memproses..." : "Konfirmasi Void"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {status === "DRAFT" && (
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={handleIssue}
        >
          <Send className="size-3.5" />
          <span>{isPending ? "Menerbitkan..." : "Terbitkan"}</span>
        </Button>
      )}
    </div>
  );
}
