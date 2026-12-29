"use client";

import { useState, useTransition } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { updateProjectServiceStatusAction } from "@/actions/project";
import {
  getServiceStatusTone,
  StatusBadge,
} from "@/components/shared/status-badge";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ServiceStatus } from "@/generated/prisma/enums";
import { SERVICE_STATUS_LABELS } from "@/lib/billing-cycle";

interface ServiceStatusDialogProps {
  projectId: string;
  projectName: string;
  currentStatus: ServiceStatus;
}

export function ServiceStatusDialog({
  projectId,
  projectName,
  currentStatus,
}: ServiceStatusDialogProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ServiceStatus>(currentStatus);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setStatus(currentStatus);
      setReason("");
      setError(null);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateProjectServiceStatusAction({
        projectId,
        serviceStatus: status,
        statusReason: reason,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success(
        `Status layanan "${projectName}" diperbarui menjadi ${SERVICE_STATUS_LABELS[status]}.`,
      );
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <ShieldAlert className="size-3.5 text-slate-500" />
            <span>Ubah Status</span>
          </Button>
        }
      />

      <DialogContent className="sm:max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              Ubah Status Layanan
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Atur status operasional manual untuk <strong>{projectName}</strong>.
              Perubahan ini dicatat di Log Audit dan ditampilkan di Portal Klien.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs text-slate-500">Status saat ini</span>
              <StatusBadge
                tone={getServiceStatusTone(currentStatus)}
                label={SERVICE_STATUS_LABELS[currentStatus]}
                withDot
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Status Baru
              </Label>
              <Select
                value={status}
                onValueChange={(val) => {
                  if (
                    val === "ACTIVE" ||
                    val === "GRACE_PERIOD" ||
                    val === "SUSPENDED"
                  ) {
                    setStatus(val);
                  }
                }}
              >
                <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Aktif</SelectItem>
                  <SelectItem value="GRACE_PERIOD">Masa Tenggang</SelectItem>
                  <SelectItem value="SUSPENDED">Ditangguhkan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status-reason" className="text-xs font-medium text-slate-700">
                Alasan Perubahan <span className="text-[#9F1239]">*</span>
              </Label>
              <Textarea
                id="status-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={5}
                placeholder="Contoh: Belum membayar invoice INV-2026-0001 setelah masa tenggang 5 hari"
                className="rounded-md border-slate-200"
              />
              <p className="text-[11px] text-slate-500">
                Wajib diisi (minimal 5 karakter) untuk jejak audit.
              </p>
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
              {isPending ? "Menyimpan..." : "Simpan Status"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
