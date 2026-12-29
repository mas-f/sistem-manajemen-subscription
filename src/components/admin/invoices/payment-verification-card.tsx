"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  confirmInvoicePaidAction,
  rejectPaymentProofAction,
} from "@/actions/payment";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type {
  InvoiceStatus,
  PaymentProofStatus,
  ServiceStatus,
} from "@/generated/prisma/enums";
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/format";

export interface AdminProofItem {
  id: string;
  transferAmount: number;
  senderBank: string;
  senderName: string;
  transferDate: string;
  fileName: string;
  mimeType: string;
  notes: string | null;
  status: PaymentProofStatus;
  rejectionReason: string | null;
  createdAt: string;
}

interface PaymentVerificationCardProps {
  invoiceId: string;
  invoiceNo: string;
  invoiceStatus: InvoiceStatus;
  projectServiceStatus: ServiceStatus | null;
  proofs: AdminProofItem[];
}

export function PaymentVerificationCard({
  invoiceId,
  invoiceNo,
  invoiceStatus,
  projectServiceStatus,
  proofs,
}: PaymentVerificationCardProps) {
  const [paymentFeeAmount, setPaymentFeeAmount] = useState("0");
  const [autoReactivate, setAutoReactivate] = useState(true);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canConfirm =
    invoiceStatus === "WAITING_VERIFICATION" || invoiceStatus === "UNPAID";
  const pendingProof = proofs.find((p) => p.status === "PENDING") ?? null;
  const latestProof = proofs[0] ?? null;

  function handleConfirmPaid() {
    startTransition(async () => {
      const res = await confirmInvoicePaidAction({
        invoiceId,
        paymentFeeAmount: Number(paymentFeeAmount || 0),
        autoReactivateProject: autoReactivate,
      });

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      if (res.reactivatedProjectName) {
        toast.success(
          `Invoice ${invoiceNo} lunas & layanan "${res.reactivatedProjectName}" diaktifkan kembali.`,
        );
      } else {
        toast.success(`Invoice ${invoiceNo} berhasil dikonfirmasi Lunas.`);
      }
    });
  }

  function handleRejectSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pendingProof) return;
    setRejectError(null);

    startTransition(async () => {
      const res = await rejectPaymentProofAction({
        invoiceId,
        proofId: pendingProof.id,
        rejectionReason,
      });

      if (!res.success) {
        setRejectError(res.error ?? "Gagal menolak bukti transfer.");
        return;
      }

      toast.success("Bukti transfer ditolak. Status invoice dikembalikan ke Belum Bayar.");
      setRejectOpen(false);
      setRejectionReason("");
    });
  }

  if (!canConfirm && proofs.length === 0) {
    return null;
  }

  return (
    <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Verifikasi Pembayaran
          </h2>
          <p className="text-xs text-slate-500">
            {pendingProof
              ? "Periksa bukti transfer dari klien lalu konfirmasi lunas dalam 1 klik."
              : canConfirm
                ? "Belum ada bukti diunggah via portal. Anda tetap dapat mengonfirmasi lunas langsung jika pembayaran diterima via WhatsApp."
                : "Riwayat bukti transfer untuk tagihan ini."}
          </p>
        </div>
        {pendingProof && (
          <StatusBadge tone="warning" label="Perlu Verifikasi" withDot />
        )}
      </CardHeader>

      <Separator className="bg-slate-200" />

      <CardContent className="space-y-4 pt-4">
        {/* Detail & Pratinjau Bukti Terbaru */}
        {latestProof && (
          <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Bukti Transfer Terbaru
                </span>
                <StatusBadge
                  tone={
                    latestProof.status === "APPROVED"
                      ? "positive"
                      : latestProof.status === "REJECTED"
                        ? "critical"
                        : "warning"
                  }
                  label={
                    latestProof.status === "APPROVED"
                      ? "Disetujui"
                      : latestProof.status === "REJECTED"
                        ? "Ditolak"
                        : "Menunggu"
                  }
                />
              </div>
              <a
                href={`/api/payments/proof/${latestProof.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Buka File Asli</span>
                <ExternalLink className="size-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div>
                <span className="text-slate-500">Nominal Transfer: </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatRupiah(latestProof.transferAmount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Tanggal Transfer: </span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(latestProof.transferDate)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Pengirim: </span>
                <span className="font-medium text-slate-900">
                  {latestProof.senderName} ({latestProof.senderBank})
                </span>
              </div>
              <div>
                <span className="text-slate-500">Diunggah: </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {formatDateTimeId(latestProof.createdAt)}
                </span>
              </div>
            </div>

            {latestProof.notes && (
              <p className="text-xs text-slate-600">
                <span className="font-medium text-slate-700">Catatan klien:</span>{" "}
                {latestProof.notes}
              </p>
            )}

            {latestProof.rejectionReason && (
              <p className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-xs text-[#9F1239]">
                Alasan penolakan: {latestProof.rejectionReason}
              </p>
            )}

            {/* Pratinjau inline gambar / tautan PDF */}
            {latestProof.mimeType.startsWith("image/") ? (
              <div className="overflow-hidden rounded-md border border-slate-200 bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/payments/proof/${latestProof.id}`}
                  alt={`Bukti transfer ${invoiceNo}`}
                  className="max-h-72 w-auto mx-auto rounded object-contain"
                />
              </div>
            ) : (
              <a
                href={`/api/payments/proof/${latestProof.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileText className="size-4 text-slate-500" />
                <span className="truncate">{latestProof.fileName}</span>
                <ExternalLink className="ml-auto size-3.5 text-slate-400" />
              </a>
            )}
          </div>
        )}

        {/* Kontrol Konfirmasi 1 Klik & Tolak Bukti */}
        {canConfirm && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="payment-fee"
                  className="text-xs font-medium text-slate-700"
                >
                  Biaya Admin Bank / Gateway (Rp, Opsional)
                </Label>
                <Input
                  id="payment-fee"
                  type="number"
                  min={0}
                  value={paymentFeeAmount}
                  onChange={(e) => setPaymentFeeAmount(e.target.value)}
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              {(projectServiceStatus === "GRACE_PERIOD" ||
                projectServiceStatus === "SUSPENDED") && (
                <label className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoReactivate}
                    onChange={(e) => setAutoReactivate(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#6D28D9]"
                  />
                  <span className="text-slate-700">
                    Aktifkan kembali layanan otomatis (jika tidak ada tagihan
                    jatuh tempo lain pada proyek ini)
                  </span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={isPending}
                onClick={handleConfirmPaid}
              >
                <CheckCircle2 className="size-4" />
                <span>
                  {isPending ? "Memproses..." : "Konfirmasi Lunas (1 Klik)"}
                </span>
              </Button>

              {pendingProof && (
                <Dialog
                  open={rejectOpen}
                  onOpenChange={(open) => {
                    setRejectOpen(open);
                    if (open) {
                      setRejectionReason("");
                      setRejectError(null);
                    }
                  }}
                >
                  <DialogTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isPending}
                        className="text-[#9F1239]"
                      >
                        <XCircle className="size-4" />
                        <span>Tolak Bukti</span>
                      </Button>
                    }
                  />

                  <DialogContent className="sm:max-w-[440px] rounded-lg border border-slate-200 bg-white shadow-sm">
                    <form onSubmit={handleRejectSubmit} className="space-y-4">
                      <DialogHeader>
                        <DialogTitle className="text-base font-semibold text-slate-900">
                          Tolak Bukti Transfer
                        </DialogTitle>
                        <DialogDescription className="text-sm text-slate-600">
                          Alasan penolakan akan ditampilkan ke klien di portal
                          agar mereka dapat mengunggah ulang bukti yang benar.
                        </DialogDescription>
                      </DialogHeader>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="reject-reason"
                          className="text-xs font-medium text-slate-700"
                        >
                          Alasan Penolakan{" "}
                          <span className="text-[#9F1239]">*</span>
                        </Label>
                        <Textarea
                          id="reject-reason"
                          rows={3}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          required
                          minLength={5}
                          placeholder="Contoh: Nominal transfer kurang Rp 10.000 atau gambar struk tidak terbaca"
                          className="rounded-md border-slate-200"
                        />
                      </div>

                      {rejectError && (
                        <p className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239]">
                          {rejectError}
                        </p>
                      )}

                      <DialogFooter className="gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setRejectOpen(false)}
                          disabled={isPending}
                        >
                          Batal
                        </Button>
                        <Button
                          type="submit"
                          variant="destructive"
                          disabled={isPending}
                        >
                          {isPending ? "Memproses..." : "Tolak Bukti"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
