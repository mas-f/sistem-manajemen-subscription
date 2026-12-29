"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  updateAppSettingsAction,
  type AppSettingsFormValues,
} from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface AppSettingsFormProps {
  initialValues: AppSettingsFormValues;
}

export function AppSettingsForm({ initialValues }: AppSettingsFormProps) {
  const [values, setValues] = useState<AppSettingsFormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateField<K extends keyof AppSettingsFormValues>(
    key: K,
    value: AppSettingsFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateAppSettingsAction(values);
      if (!result.success) {
        const message = result.error ?? "Gagal menyimpan pengaturan.";
        setError(message);
        toast.error(message);
        return;
      }
      toast.success("Pengaturan aplikasi berhasil disimpan.");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Pengaturan Aplikasi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola identitas usaha, rekening transfer manual, kebijakan pajak,
            dan parameter penagihan otomatis.
          </p>
        </div>

        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "Simpan Pengaturan"}
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Identitas Usaha & Kontak */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Identitas Usaha &amp; Kontak
            </h2>
            <p className="text-xs text-slate-500">
              Ditampilkan pada invoice, kuitansi PDF, dan email notifikasi.
            </p>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="businessName"
                className="text-xs font-medium text-slate-700"
              >
                Nama Usaha / Tim
              </Label>
              <Input
                id="businessName"
                value={values.businessName}
                onChange={(e) => updateField("businessName", e.target.value)}
                required
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="businessEmail"
                  className="text-xs font-medium text-slate-700"
                >
                  Email Billing
                </Label>
                <Input
                  id="businessEmail"
                  type="email"
                  value={values.businessEmail}
                  onChange={(e) => updateField("businessEmail", e.target.value)}
                  placeholder="billing@kelolahub.id"
                  className="rounded-md border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="businessWhatsapp"
                  className="text-xs font-medium text-slate-700"
                >
                  WhatsApp Admin
                </Label>
                <Input
                  id="businessWhatsapp"
                  value={values.businessWhatsapp}
                  onChange={(e) =>
                    updateField("businessWhatsapp", e.target.value)
                  }
                  placeholder="0812xxxxxxxx"
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="businessAddress"
                className="text-xs font-medium text-slate-700"
              >
                Alamat Usaha
              </Label>
              <Textarea
                id="businessAddress"
                rows={3}
                value={values.businessAddress}
                onChange={(e) => updateField("businessAddress", e.target.value)}
                placeholder="Alamat lengkap kantor / studio"
                className="rounded-md border-slate-200"
              />
            </div>
          </CardContent>
        </Card>

        {/* Rekening Bank Transfer Manual */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Rekening Transfer Manual
            </h2>
            <p className="text-xs text-slate-500">
              Informasi tujuan transfer yang ditampilkan kepada klien pada
              halaman tagihan.
            </p>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="bankName"
                className="text-xs font-medium text-slate-700"
              >
                Nama Bank
              </Label>
              <Input
                id="bankName"
                value={values.bankName}
                onChange={(e) => updateField("bankName", e.target.value)}
                placeholder="BCA / Mandiri / BNI"
                className="rounded-md border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="bankAccountNumber"
                className="text-xs font-medium text-slate-700"
              >
                Nomor Rekening
              </Label>
              <Input
                id="bankAccountNumber"
                value={values.bankAccountNumber}
                onChange={(e) =>
                  updateField("bankAccountNumber", e.target.value)
                }
                placeholder="1234567890"
                className="rounded-md border-slate-200 font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="bankAccountHolder"
                className="text-xs font-medium text-slate-700"
              >
                Atas Nama Rekening
              </Label>
              <Input
                id="bankAccountHolder"
                value={values.bankAccountHolder}
                onChange={(e) =>
                  updateField("bankAccountHolder", e.target.value)
                }
                placeholder="KelolaHub Studio"
                className="rounded-md border-slate-200"
              />
            </div>
          </CardContent>
        </Card>

        {/* Pengaturan Pajak */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Status PKP &amp; Pajak Default
            </h2>
            <p className="text-xs text-slate-500">
              Digunakan sebagai nilai bawaan saat menerbitkan tagihan baru.
            </p>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            <div className="flex items-center justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div>
                <Label
                  htmlFor="isPkp"
                  className="text-sm font-medium text-slate-900"
                >
                  Status Pengusaha Kena Pajak (PKP)
                </Label>
                <p className="text-xs text-slate-500">
                  Aktifkan jika entitas usaha terdaftar sebagai PKP.
                </p>
              </div>
              <Switch
                id="isPkp"
                checked={values.isPkp}
                onCheckedChange={(checked) => updateField("isPkp", checked)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div>
                <Label
                  htmlFor="defaultTaxEnabled"
                  className="text-sm font-medium text-slate-900"
                >
                  Aktifkan Pajak Default
                </Label>
                <p className="text-xs text-slate-500">
                  Terapkan tarif pajak secara otomatis pada pembuatan invoice.
                </p>
              </div>
              <Switch
                id="defaultTaxEnabled"
                checked={values.defaultTaxEnabled}
                onCheckedChange={(checked) =>
                  updateField("defaultTaxEnabled", checked)
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="defaultTaxRatePercent"
                className="text-xs font-medium text-slate-700"
              >
                Tarif Pajak Default (%)
              </Label>
              <Input
                id="defaultTaxRatePercent"
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={values.defaultTaxRatePercent}
                onChange={(e) =>
                  updateField(
                    "defaultTaxRatePercent",
                    e.target.value === "" ? 0 : Number(e.target.value),
                  )
                }
                className="rounded-md border-slate-200 font-mono tabular-nums"
              />
              <p className="text-xs text-slate-500">
                Isi <span className="font-mono">0</span> untuk non-PKP atau
                tarif sesuai ketentuan (misal <span className="font-mono">11</span>{" "}
                atau <span className="font-mono">12</span>).
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Parameter Penagihan & Masa Tenggang */}
        <Card className="bg-white border border-slate-200 rounded-lg shadow-none">
          <CardHeader className="pb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Parameter Penagihan &amp; Masa Tenggang
            </h2>
            <p className="text-xs text-slate-500">
              Mengatur awalan nomor tagihan, jadwal penerbitan otomatis, dan
              masa tenggang standar.
            </p>
          </CardHeader>
          <Separator className="bg-slate-200" />
          <CardContent className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="invoicePrefix"
                className="text-xs font-medium text-slate-700"
              >
                Prefix Nomor Invoice
              </Label>
              <Input
                id="invoicePrefix"
                value={values.invoicePrefix}
                onChange={(e) =>
                  updateField("invoicePrefix", e.target.value.toUpperCase())
                }
                placeholder="INV"
                required
                className="rounded-md border-slate-200 font-mono uppercase"
              />
              <p className="text-xs text-slate-500">
                Format contoh:{" "}
                <span className="font-mono tabular-nums">
                  {values.invoicePrefix || "INV"}-2026-0001
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="defaultGracePeriodDays"
                  className="text-xs font-medium text-slate-700"
                >
                  Masa Tenggang Default (Hari)
                </Label>
                <Input
                  id="defaultGracePeriodDays"
                  type="number"
                  min={0}
                  max={60}
                  value={values.defaultGracePeriodDays}
                  onChange={(e) =>
                    updateField(
                      "defaultGracePeriodDays",
                      e.target.value === "" ? 0 : Number(e.target.value),
                    )
                  }
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="autoInvoiceDaysBefore"
                  className="text-xs font-medium text-slate-700"
                >
                  Terbit Otomatis (H-Hari)
                </Label>
                <Input
                  id="autoInvoiceDaysBefore"
                  type="number"
                  min={1}
                  max={60}
                  value={values.autoInvoiceDaysBefore}
                  onChange={(e) =>
                    updateField(
                      "autoInvoiceDaysBefore",
                      e.target.value === "" ? 14 : Number(e.target.value),
                    )
                  }
                  className="rounded-md border-slate-200 font-mono tabular-nums"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
