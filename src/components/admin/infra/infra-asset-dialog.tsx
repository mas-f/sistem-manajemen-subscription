"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createInfraAssetAction,
  updateInfraAssetAction,
} from "@/actions/infra";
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
import type { BillingCycle, InfraAssetType } from "@/generated/prisma/enums";

export interface ProjectOption {
  id: string;
  name: string;
  clientName: string;
}

export interface EditableInfraAsset {
  id: string;
  type: InfraAssetType;
  provider: string;
  label: string;
  hostnameOrDomain: string;
  costAmount: number;
  billingCycle: BillingCycle;
  renewalDate: string; // YYYY-MM-DD
  credentialRef: string | null;
  notes: string | null;
  projectLinks: Array<{
    projectId: string;
    costAllocationPct: number;
  }>;
}

interface InfraAssetDialogProps {
  mode: "create" | "edit";
  asset?: EditableInfraAsset;
  projectOptions: ProjectOption[];
}

function defaultRenewalIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

export function InfraAssetDialog({
  mode,
  asset,
  projectOptions,
}: InfraAssetDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [type, setType] = useState<InfraAssetType>(asset?.type ?? "VPS");
  const [provider, setProvider] = useState(asset?.provider ?? "IDCloudHost");
  const [label, setLabel] = useState(asset?.label ?? "");
  const [hostnameOrDomain, setHostnameOrDomain] = useState(
    asset?.hostnameOrDomain ?? "",
  );
  const [costAmount, setCostAmount] = useState(
    asset ? String(asset.costAmount) : "",
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    asset?.billingCycle ?? "MONTHLY",
  );
  const [renewalDate, setRenewalDate] = useState(
    asset?.renewalDate ?? defaultRenewalIso(),
  );
  const [credentialRef, setCredentialRef] = useState(
    asset?.credentialRef ?? "",
  );
  const [notes, setNotes] = useState(asset?.notes ?? "");
  const [projectLinks, setProjectLinks] = useState<
    Array<{ projectId: string; costAllocationPct: number }>
  >(asset?.projectLinks ?? []);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setError(null);
      setType(asset?.type ?? "VPS");
      setProvider(asset?.provider ?? "IDCloudHost");
      setLabel(asset?.label ?? "");
      setHostnameOrDomain(asset?.hostnameOrDomain ?? "");
      setCostAmount(asset ? String(asset.costAmount) : "");
      setBillingCycle(asset?.billingCycle ?? "MONTHLY");
      setRenewalDate(asset?.renewalDate ?? defaultRenewalIso());
      setCredentialRef(asset?.credentialRef ?? "");
      setNotes(asset?.notes ?? "");
      setProjectLinks(asset?.projectLinks ?? []);
      setSelectedProjectId("");
    }
  }

  function handleAddProjectLink() {
    if (!selectedProjectId) return;
    if (projectLinks.some((l) => l.projectId === selectedProjectId)) {
      return;
    }
    setProjectLinks((prev) => [
      ...prev,
      { projectId: selectedProjectId, costAllocationPct: 100 },
    ]);
    setSelectedProjectId("");
  }

  function handleRemoveProjectLink(projectId: string) {
    setProjectLinks((prev) => prev.filter((l) => l.projectId !== projectId));
  }

  function handleUpdateAllocation(projectId: string, pct: number) {
    setProjectLinks((prev) =>
      prev.map((l) =>
        l.projectId === projectId
          ? { ...l, costAllocationPct: Math.max(1, Math.min(100, pct)) }
          : l,
      ),
    );
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const payload = {
        type,
        provider,
        label,
        hostnameOrDomain,
        costAmount: Number(costAmount || 0),
        billingCycle,
        renewalDate,
        credentialRef,
        notes,
        projectLinks,
      };

      const result =
        mode === "edit" && asset
          ? await updateInfraAssetAction(asset.id, payload)
          : await createInfraAssetAction(payload);

      if (!result.success) {
        setError(result.error);
        return;
      }

      toast.success(
        mode === "edit"
          ? "Aset infrastruktur berhasil diperbarui."
          : "Aset infrastruktur baru berhasil ditambahkan.",
      );
      setOpen(false);
    });
  }

  const availableProjects = projectOptions.filter(
    (p) => !projectLinks.some((l) => l.projectId === p.id),
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          mode === "create" ? (
            <Button>
              <Plus className="size-4" />
              <span>Tambah Aset</span>
            </Button>
          ) : (
            <Button variant="outline" size="xs">
              <Pencil className="size-3" />
              <span>Edit</span>
            </Button>
          )
        }
      />

      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900">
              {mode === "create"
                ? "Tambah Aset Infrastruktur"
                : "Edit Aset Infrastruktur"}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600">
              Catat VPS, domain, storage, modal pokok, jadwal perpanjangan, dan
              proyek yang menggunakan aset ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700">
                  Tipe Aset
                </Label>
                <Select
                  value={type}
                  onValueChange={(val) => {
                    if (
                      val === "VPS" ||
                      val === "DOMAIN" ||
                      val === "STORAGE" ||
                      val === "OTHER"
                    ) {
                      setType(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full rounded-md border-slate-200 bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VPS">VPS</SelectItem>
                    <SelectItem value="DOMAIN">Domain</SelectItem>
                    <SelectItem value="STORAGE">Storage</SelectItem>
                    <SelectItem value="OTHER">Lainnya</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="infra-provider" className="text-xs font-medium text-slate-700">
                  Provider
                </Label>
                <Input
                  id="infra-provider"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="IDCloudHost / Cloudflare / Niagahoster"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="infra-label" className="text-xs font-medium text-slate-700">
                  Label Aset
                </Label>
                <Input
                  id="infra-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Contoh: VPS Produksi Konveksi Jaya"
                  required
                  className="rounded-md border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="infra-host" className="text-xs font-medium text-slate-700">
                  Hostname / Domain
                </Label>
                <Input
                  id="infra-host"
                  value={hostnameOrDomain}
                  onChange={(e) => setHostnameOrDomain(e.target.value)}
                  placeholder="vps-01.domain.com"
                  required
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="infra-cost" className="text-xs font-medium text-slate-700">
                  Modal Pokok (Rp)
                </Label>
                <Input
                  id="infra-cost"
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
                <Label className="text-xs font-medium text-slate-700">
                  Siklus Bayar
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
                    <SelectItem value="QUARTERLY">Triwulanan</SelectItem>
                    <SelectItem value="SEMIANNUAL">Semesteran</SelectItem>
                    <SelectItem value="ANNUAL">Tahunan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="infra-renewal" className="text-xs font-medium text-slate-700">
                  Tgl Perpanjangan
                </Label>
                <Input
                  id="infra-renewal"
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  required
                  className="rounded-md border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="infra-cred" className="text-xs font-medium text-slate-700">
                Referensi Kredensial (Opsional)
              </Label>
              <Input
                id="infra-cred"
                value={credentialRef}
                onChange={(e) => setCredentialRef(e.target.value)}
                placeholder="Contoh: Bitwarden / KelolaHub / VPS Konveksi"
                className="rounded-md border-slate-200"
              />
              <p className="text-[11px] text-[#92400E]">
                Isi nama entri di password manager, jangan tempel password
                SSH/panel di sini.
              </p>
            </div>

            {/* Relasi Proyek (ProjectInfraLink) */}
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
              <Label className="text-xs font-medium text-slate-700">
                Proyek Terhubung &amp; Alokasi Biaya (%)
              </Label>

              {availableProjects.length > 0 && (
                <div className="flex items-center gap-2">
                  <Select
                    value={selectedProjectId}
                    onValueChange={(v) => setSelectedProjectId(v ?? "")}
                  >
                    <SelectTrigger className="flex-1 rounded-md border-slate-200 bg-white">
                      <SelectValue placeholder="Pilih proyek untuk dihubungkan..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableProjects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} — {p.clientName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddProjectLink}
                    disabled={!selectedProjectId}
                  >
                    Tambah
                  </Button>
                </div>
              )}

              {projectLinks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada proyek terhubung ke aset ini.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {projectLinks.map((link) => {
                    const proj = projectOptions.find(
                      (p) => p.id === link.projectId,
                    );
                    return (
                      <div
                        key={link.projectId}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-slate-800">
                          {proj
                            ? `${proj.name} (${proj.clientName})`
                            : link.projectId}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            value={link.costAllocationPct}
                            onChange={(e) =>
                              handleUpdateAllocation(
                                link.projectId,
                                Number(e.target.value || 100),
                              )
                            }
                            className="h-7 w-16 rounded-md border-slate-200 text-right font-mono text-xs tabular-nums"
                          />
                          <span className="text-slate-500">%</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              handleRemoveProjectLink(link.projectId)
                            }
                            aria-label="Hapus relasi proyek"
                          >
                            <Trash2 className="size-3.5 text-slate-400" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="infra-notes" className="text-xs font-medium text-slate-700">
                Catatan (Opsional)
              </Label>
              <Textarea
                id="infra-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Spesifikasi vCPU/RAM atau catatan teknis lainnya"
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
              {isPending ? "Menyimpan..." : "Simpan Aset"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
