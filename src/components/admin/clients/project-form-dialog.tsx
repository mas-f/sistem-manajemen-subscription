"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createProjectAction } from "@/actions/project";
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
import { Textarea } from "@/components/ui/textarea";

interface ProjectFormDialogProps {
  clientId: string;
  clientName: string;
  defaultGracePeriodDays: number;
}

export function ProjectFormDialog({
  clientId,
  clientName,
  defaultGracePeriodDays,
}: ProjectFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [appUrl, setAppUrl] = useState("");
  const [description, setDescription] = useState("");
  const [gracePeriodDays, setGracePeriodDays] = useState(defaultGracePeriodDays);
  const [initialBuildPrice, setInitialBuildPrice] = useState("");
  const [handoverDate, setHandoverDate] = useState("");

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setError(null);
      setName("");
      setAppUrl("");
      setDescription("");
      setGracePeriodDays(defaultGracePeriodDays);
      setInitialBuildPrice("");
      setHandoverDate("");
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createProjectAction({
        clientId,
        name,
        appUrl,
        description,
        gracePeriodDays,
        initialBuildPrice: initialBuildPrice === "" ? null : Number(initialBuildPrice),
        handoverDate: handoverDate || undefined,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success("Proyek baru berhasil ditambahkan.");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button size="sm">
            <Plus className="size-4" />
            <span>Tambah Proyek</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[500px] rounded-lg border border-slate-200 bg-white shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              Tambah Proyek Baru
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Tambahkan aplikasi atau layanan yang dikelola untuk{" "}
              <strong>{clientName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="proj-name" className="text-xs font-medium text-slate-700">
                Nama Proyek / Aplikasi
              </Label>
              <Input
                id="proj-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Sistem ERP Konveksi"
                required
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-url" className="text-xs font-medium text-slate-700">
                URL Aplikasi (Opsional)
              </Label>
              <Input
                id="proj-url"
                type="url"
                value={appUrl}
                onChange={(e) => setAppUrl(e.target.value)}
                placeholder="https://erp.domainklien.com"
                className="rounded-md border-slate-200 font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="proj-price" className="text-xs font-medium text-slate-700">
                  Nilai Build Awal (Rp)
                </Label>
                <Input
                  id="proj-price"
                  type="number"
                  min={0}
                  value={initialBuildPrice}
                  onChange={(e) => setInitialBuildPrice(e.target.value)}
                  placeholder="5000000"
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proj-grace" className="text-xs font-medium text-slate-700">
                  Masa Tenggang (Hari)
                </Label>
                <Input
                  id="proj-grace"
                  type="number"
                  min={0}
                  max={60}
                  value={gracePeriodDays}
                  onChange={(e) =>
                    setGracePeriodDays(
                      e.target.value === "" ? 0 : Number(e.target.value),
                    )
                  }
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proj-handover" className="text-xs font-medium text-slate-700">
                  Tgl Serah Terima
                </Label>
                <Input
                  id="proj-handover"
                  type="date"
                  value={handoverDate}
                  onChange={(e) => setHandoverDate(e.target.value)}
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-desc" className="text-xs font-medium text-slate-700">
                Deskripsi Singkat (Opsional)
              </Label>
              <Textarea
                id="proj-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ruang lingkup aplikasi ERP/layanan"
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
              {isPending ? "Menyimpan..." : "Simpan Proyek"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
