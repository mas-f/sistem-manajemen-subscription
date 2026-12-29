"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { normalizeWhatsappNumber } from "@/lib/format";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const appSettingsSchema = z.object({
  businessName: z.string().trim().min(2, "Nama usaha minimal 2 karakter.").max(120),
  businessAddress: z.string().trim().max(500).default(""),
  businessEmail: z
    .string()
    .trim()
    .email("Format email usaha tidak valid.")
    .or(z.literal(""))
    .default(""),
  businessWhatsapp: z.string().trim().max(30).default(""),
  bankName: z.string().trim().max(80).default(""),
  bankAccountNumber: z.string().trim().max(60).default(""),
  bankAccountHolder: z.string().trim().max(120).default(""),
  isPkp: z.boolean(),
  defaultTaxEnabled: z.boolean(),
  defaultTaxRatePercent: z.coerce
    .number()
    .min(0, "Tarif pajak minimal 0%.")
    .max(100, "Tarif pajak maksimal 100%."),
  defaultGracePeriodDays: z.coerce
    .number()
    .int("Masa tenggang harus bilangan bulat.")
    .min(0, "Masa tenggang minimal 0 hari.")
    .max(60, "Masa tenggang maksimal 60 hari."),
  autoInvoiceDaysBefore: z.coerce
    .number()
    .int("Hari penerbitan otomatis harus bilangan bulat.")
    .min(1, "Minimal H-1 sebelum jatuh tempo.")
    .max(60, "Maksimal H-60 sebelum jatuh tempo."),
  invoicePrefix: z
    .string()
    .trim()
    .min(2, "Prefix invoice minimal 2 karakter.")
    .max(12, "Prefix invoice maksimal 12 karakter.")
    .regex(/^[A-Za-z0-9-]+$/, "Prefix hanya boleh huruf, angka, dan tanda hubung.")
    .transform((v) => v.toUpperCase()),
});

export type AppSettingsFormValues = z.infer<typeof appSettingsSchema>;

export interface UpdateAppSettingsResult {
  success: boolean;
  error?: string;
}

export async function updateAppSettingsAction(
  input: AppSettingsFormValues,
): Promise<UpdateAppSettingsResult> {
  const admin = await requireAdmin();

  const parsed = appSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid.",
    };
  }

  const data = parsed.data;
  const normalizedWa = data.businessWhatsapp
    ? normalizeWhatsappNumber(data.businessWhatsapp)
    : "";

  const existing = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });

  const payload = {
    businessName: data.businessName,
    businessAddress: data.businessAddress,
    businessEmail: data.businessEmail,
    businessWhatsapp: normalizedWa,
    bankName: data.bankName,
    bankAccountNumber: data.bankAccountNumber,
    bankAccountHolder: data.bankAccountHolder,
    isPkp: data.isPkp,
    defaultTaxEnabled: data.defaultTaxEnabled,
    defaultTaxRatePercent: data.defaultTaxRatePercent,
    defaultGracePeriodDays: data.defaultGracePeriodDays,
    autoInvoiceDaysBefore: data.autoInvoiceDaysBefore,
    invoicePrefix: data.invoicePrefix,
  };

  await prisma.$transaction([
    prisma.appSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        ...payload,
      },
      update: payload,
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "APP_SETTINGS_UPDATED",
        entityType: "AppSettings",
        entityId: "default",
        beforeJson: existing
          ? {
              ...existing,
              defaultTaxRatePercent: decimalToNumber(
                existing.defaultTaxRatePercent,
              ),
            }
          : undefined,
        afterJson: payload,
      },
    }),
  ]);

  revalidatePath("/admin/pengaturan");
  return { success: true };
}
