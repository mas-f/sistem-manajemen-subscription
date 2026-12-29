"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

const MAX_BYTES = 5 * 1024 * 1024;

interface UploadProofFormProps {
  invoiceId: string;
  defaultTransferAmount: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function UploadProofForm({
  invoiceId,
  defaultTransferAmount,
}: UploadProofFormProps) {
  const router = useRouter();
  const [transferAmount, setTransferAmount] = useState(
    String(defaultTransferAmount),
  );
  const [senderBank, setSenderBank] = useState("");
  const [senderName, setSenderName] = useState("");
  const [transferDate, setTransferDate] = useState(todayIso);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError("Pilih file bukti transfer (JPG, PNG, atau PDF) terlebih dahulu.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setError("Ukuran file melebihi batas maksimum 5 MB.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("transferAmount", transferAmount);
      formData.append("senderBank", senderBank);
      formData.append("senderName", senderName);
      formData.append("transferDate", transferDate);
      formData.append("notes", notes);
      formData.append("file", file);

      const response = await fetch(`/api/portal/invoices/${invoiceId}/proof`, {
        method: "POST",
        body: formData,
      });

      const body = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !body.ok) {
        const message = body.error ?? "Gagal mengunggah bukti transfer.";
        setError(message);
        toast.error(message);
        return;
      }

      toast.success(
        "Bukti transfer berhasil diunggah dan sedang diperiksa oleh tim kami.",
      );
      router.refresh();
    } catch {
      const message = "Terjadi kesalahan jaringan saat mengunggah bukti.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
      <CardHeader className="pb-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Unggah Bukti Transfer
        </h2>
        <p className="text-xs text-slate-500">
          Lampirkan struk atau tangkapan layar mutasi transfer (JPG, PNG, atau
          PDF, maksimal 5 MB).
        </p>
      </CardHeader>
      <Separator className="bg-slate-200" />
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="proof-amount"
                className="text-xs font-medium text-slate-700"
              >
                Nominal Transfer (Rp)
              </Label>
              <Input
                id="proof-amount"
                type="number"
                min={1}
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                required
                className="rounded-md border-slate-200 font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="proof-date"
                className="text-xs font-medium text-slate-700"
              >
                Tanggal Transfer
              </Label>
              <Input
                id="proof-date"
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                required
                className="rounded-md border-slate-200 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="proof-bank"
                className="text-xs font-medium text-slate-700"
              >
                Bank Pengirim
              </Label>
              <Input
                id="proof-bank"
                value={senderBank}
                onChange={(e) => setSenderBank(e.target.value)}
                placeholder="Contoh: BCA / Mandiri / BRI"
                required
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="proof-sender"
                className="text-xs font-medium text-slate-700"
              >
                Nama Pemilik Rekening Pengirim
              </Label>
              <Input
                id="proof-sender"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Sesuai nama di rekening pengirim"
                required
                className="rounded-md border-slate-200"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="proof-file"
              className="text-xs font-medium text-slate-700"
            >
              File Bukti Transfer (JPG / PNG / PDF, maks. 5 MB)
            </Label>
            <Input
              id="proof-file"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
              className="rounded-md border-slate-200 bg-white file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="proof-notes"
              className="text-xs font-medium text-slate-700"
            >
              Catatan Tambahan (Opsional)
            </Label>
            <Textarea
              id="proof-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Transfer via m-BCA pukul 10.15 WIB"
              className="rounded-md border-slate-200"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#9F1239]"
            >
              {error}
            </p>
          )}

          <Button type="submit" disabled={submitting} className="w-full">
            <Upload className="size-4" />
            <span>{submitting ? "Mengunggah..." : "Unggah Bukti"}</span>
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}
