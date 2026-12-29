"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createSubscriptionItemAction } from "@/actions/project";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { BillingCycle, SubscriptionCategory } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";

export interface InfraOption {
  id: string;
  label: string;
  provider: string;
  costAmount: number;
  billingCycle: BillingCycle;
}

interface SubscriptionItemDialogProps {
  projectId: string;
  projectName: string;
  infraOptions: InfraOption[];
}

function getDefaultNextMonthIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

export function SubscriptionItemDialog({
  projectId,
  projectName,
  infraOptions,
}: SubscriptionItemDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [category, setCategory] = useState<SubscriptionCategory>("VPS_RECURRING");
  const [infraAssetId, setInfraAssetId] = useState<string>("NONE");
  const [label, setLabel] = useState("");
  const [priceAmount, setPriceAmount] = useState("");
  const [costAmount, setCostAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [nextBillingDate, setNextBillingDate] = useState(getDefaultNextMonthIso);
  const [notes, setNotes] = useState("");

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setError(null);
      setCategory("VPS_RECURRING");
      setInfraAssetId("NONE");
      setLabel("");
      setPriceAmount("");
      setCostAmount("");
      setBillingCycle("MONTHLY");
      setNextBillingDate(getDefaultNextMonthIso());
      setNotes("");
    }
  }

  function handleSelectInfra(value: string | null) {
    const nextVal = value ?? "NONE";
    setInfraAssetId(nextVal);
    if (nextVal !== "NONE") {
      const asset = infraOptions.find((a) => a.id === nextVal);
      if (asset) {
        setCostAmount(String(asset.costAmount));
        setBillingCycle(asset.billingCycle);
        if (!label.trim()) {
          setLabel(asset.label);
        }
      }
    }
  }

  const parsedPrice = Number(priceAmount || 0);
  const parsedCost = Number(costAmount || 0);
  const grossMargin = parsedPrice - parsedCost;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createSubscriptionItemAction({
        projectId,
        infraAssetId: infraAssetId === "NONE" ? undefined : infraAssetId,
        category,
        label,
        priceAmount: parsedPrice,
        costAmount: parsedCost,
        billingCycle,
        nextBillingDate,
        notes,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success("Item langganan berhasil ditambahkan.");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <Plus className="size-3.5" />
            <span>Tambah Langganan</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[520px] rounded-lg border border-slate-200 bg-white shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              Tambah Item Langganan
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Buat item tagihan berulang (VPS terpisah, Domain tahunan, atau
              Paket All-In) untuk <strong>{projectName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Kategori
                </Label>
                <Select
                  value={category}
                  onValueChange={(val) => {
                    if (
                      val === "VPS_RECURRING" ||
                      val === "DOMAIN_RECURRING" ||
                      val === "BUNDLE_ALL_IN" ||
                      val === "OTHER_RECURRING"
                    ) {
                      setCategory(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VPS_RECURRING">VPS Berulang</SelectItem>
                    <SelectItem value="DOMAIN_RECURRING">Domain Tahunan</SelectItem>
                    <SelectItem value="BUNDLE_ALL_IN">Paket All-In</SelectItem>
                    <SelectItem value="OTHER_RECURRING">Lainnya</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Siklus Tagih
                </Label>
                <Select
                  value={billingCycle}
                  onValueChange={(val) => {
                    if (
                      val === "MONTHLY" ||
                      val === "QUARTERLY" ||
                      val === "SEMIANNUAL" ||
                      val === "ANNUAL"
                    ) {
                      setBillingCycle(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">Bulanan</SelectItem>
                    <SelectItem value="QUARTERLY">Triwulanan (3 Bln)</SelectItem>
                    <SelectItem value="SEMIANNUAL">Semesteran (6 Bln)</SelectItem>
                    <SelectItem value="ANNUAL">Tahunan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {infraOptions.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Hubungkan ke Aset Infrastruktur (Opsional)
                </Label>
                <Select value={infraAssetId} onValueChange={handleSelectInfra}>
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue placeholder="Pilih aset untuk isi modal otomatis" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Tidak dihubungkan</SelectItem>
                    {infraOptions.map((asset) => (
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.label} ({asset.provider} — {formatRupiah(asset.costAmount)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sub-label" className="text-xs font-medium text-slate-700">
                Label Item
              </Label>
              <Input
                id="sub-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Contoh: Server VPS Bulanan (IDCloudHost)"
                required
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sub-cost" className="text-xs font-medium text-slate-700">
                  Harga Modal (Rp)
                </Label>
                <Input
                  id="sub-cost"
                  type="number"
                  min={0}
                  value={costAmount}
                  onChange={(e) => setCostAmount(e.target.value)}
                  placeholder="87000"
                  required
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-price" className="text-xs font-medium text-slate-700">
                  Harga Jual (Rp)
                </Label>
                <Input
                  id="sub-price"
                  type="number"
                  min={0}
                  value={priceAmount}
                  onChange={(e) => setPriceAmount(e.target.value)}
                  placeholder="100000"
                  required
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-date" className="text-xs font-medium text-slate-700">
                  Tagih Berikutnya
                </Label>
                <Input
                  id="sub-date"
                  type="date"
                  value={nextBillingDate}
                  onChange={(e) => setNextBillingDate(e.target.value)}
                  required
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-600">Estimasi Margin Kotor / Siklus</span>
              <span
                className={`font-mono font-medium tabular-nums ${
                  grossMargin < 0 ? "text-[#9F1239]" : "text-[#065F46]"
                }`}
              >
                {formatRupiah(grossMargin)}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub-notes" className="text-xs font-medium text-slate-700">
                Catatan (Opsional)
              </Label>
              <Textarea
                id="sub-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detail spesifikasi atau kesepakatan harga"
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
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Menyimpan..." : "Simpan Langganan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
