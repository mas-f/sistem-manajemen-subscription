"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  createClientAction,
  updateClientAction,
  type ClientFormInput,
} from "@/actions/client";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export interface EditableClientData {
  id: string;
  name: string;
  picName: string;
  whatsapp: string;
  email: string;
  address: string | null;
  notes: string | null;
  isActive: boolean;
}

interface ClientFormDialogProps {
  mode: "create" | "edit";
  client?: EditableClientData;
}

export function ClientFormDialog({ mode, client }: ClientFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [values, setValues] = useState<ClientFormInput>(() => ({
    name: client?.name ?? "",
    picName: client?.picName ?? "",
    whatsapp: client?.whatsapp ?? "",
    email: client?.email ?? "",
    address: client?.address ?? "",
    notes: client?.notes ?? "",
    isActive: client?.isActive ?? true,
  }));

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setError(null);
      setValues({
        name: client?.name ?? "",
        picName: client?.picName ?? "",
        whatsapp: client?.whatsapp ?? "",
        email: client?.email ?? "",
        address: client?.address ?? "",
        notes: client?.notes ?? "",
        isActive: client?.isActive ?? true,
      });
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result =
        mode === "edit" && client
          ? await updateClientAction(client.id, values)
          : await createClientAction(values);

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success(
        mode === "edit"
          ? "Data klien berhasil diperbarui."
          : "Klien baru berhasil ditambahkan.",
      );
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          mode === "create" ? (
            <Button>
              <Plus className="size-4" />
              <span>Tambah Klien</span>
            </Button>
          ) : (
            <Button variant="outline" size="sm">
              <Pencil className="size-3.5" />
              <span>Edit Klien</span>
            </Button>
          )
        }
      />

      <DialogContent className="sm:max-w-[520px] rounded-lg border border-slate-200 bg-white shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              {mode === "create" ? "Tambah Klien Baru" : "Edit Data Klien"}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Nomor WhatsApp akan otomatis dinormalisasi ke format internasional{" "}
              <span className="font-mono">628...</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="client-name" className="text-xs font-medium text-slate-700">
                  Nama Usaha / Instansi
                </Label>
                <Input
                  id="client-name"
                  value={values.name}
                  onChange={(e) => setValues((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Contoh: Konveksi Jaya"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="client-pic" className="text-xs font-medium text-slate-700">
                  Nama PIC
                </Label>
                <Input
                  id="client-pic"
                  value={values.picName}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, picName: e.target.value }))
                  }
                  placeholder="Contoh: Hendra Wijaya"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="client-wa" className="text-xs font-medium text-slate-700">
                  Nomor WhatsApp
                </Label>
                <Input
                  id="client-wa"
                  value={values.whatsapp}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, whatsapp: e.target.value }))
                  }
                  placeholder="0812-3456-7890"
                  required
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="client-email" className="text-xs font-medium text-slate-700">
                  Email Klien
                </Label>
                <Input
                  id="client-email"
                  type="email"
                  value={values.email}
                  onChange={(e) =>
                    setValues((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="finance@perusahaan.co.id"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-address" className="text-xs font-medium text-slate-700">
                Alamat (Opsional)
              </Label>
              <Input
                id="client-address"
                value={values.address ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Kota / Alamat usaha"
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="client-notes" className="text-xs font-medium text-slate-700">
                Catatan Internal (Opsional)
              </Label>
              <Textarea
                id="client-notes"
                rows={2}
                value={values.notes ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Catatan singkat terkait kontrak atau preferensi klien"
                className="rounded-md border-slate-200"
              />
            </div>

            {mode === "edit" && (
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div>
                  <Label htmlFor="client-active" className="text-xs font-medium text-slate-900">
                    Status Klien Aktif
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Menonaktifkan klien akan memblokir login akun portalnya.
                  </p>
                </div>
                <Switch
                  id="client-active"
                  checked={Boolean(values.isActive)}
                  onCheckedChange={(checked) =>
                    setValues((p) => ({ ...p, isActive: checked }))
                  }
                />
              </div>
            )}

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
              {isPending
                ? "Menyimpan..."
                : mode === "create"
                  ? "Simpan Klien"
                  : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
