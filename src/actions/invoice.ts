"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import {
  runDailyBillingJob,
  type BillingCronResult,
} from "@/lib/cron-billing";
import {
  calculateInvoiceTotals,
  computeBillingPeriod,
} from "@/lib/invoice-calc";
import { generateNextInvoiceNumber } from "@/lib/invoice-number";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const invoiceLineInputSchema = z.object({
  subscriptionItemId: z.string().trim().optional().nullable(),
  itemType: z.enum([
    "VPS_RECURRING",
    "DOMAIN_RECURRING",
    "BUNDLE_ALL_IN",
    "ADDON_FEATURE",
    "CUSTOM",
  ]),
  description: z.string().trim().min(2, "Deskripsi item minimal 2 karakter.").max(300),
  quantity: z.coerce.number().int().min(1, "Qty minimal 1.").max(9999),
  unitPrice: z.coerce.number().min(0, "Harga satuan tidak boleh negatif."),
  costSnapshotAmount: z.coerce.number().min(0, "Modal tidak boleh negatif.").default(0),
  billingCycle: z
    .enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL"])
    .optional()
    .nullable(),
  periodStart: z.string().trim().optional().nullable(),
  periodEnd: z.string().trim().optional().nullable(),
  billingPeriodKey: z.string().trim().optional().nullable(),
});

const createInvoiceSchema = z.object({
  clientId: z.string().trim().min(1, "Klien wajib dipilih."),
  projectId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v !== "NONE" ? v : null)),
  status: z.enum(["DRAFT", "UNPAID"]),
  issueDate: z
    .string()
    .trim()
    .min(1, "Tanggal terbit wajib diisi.")
    .transform((v) => new Date(v)),
  dueDate: z
    .string()
    .trim()
    .min(1, "Tanggal jatuh tempo wajib diisi.")
    .transform((v) => new Date(v)),
  taxEnabled: z.boolean(),
  taxRatePercent: z.coerce.number().min(0).max(100),
  notes: z.string().trim().max(1000).optional().default(""),
  lines: z
    .array(invoiceLineInputSchema)
    .min(1, "Minimal 1 baris item tagihan wajib ditambahkan."),
});

export type CreateInvoiceInput = z.input<typeof createInvoiceSchema>;

export type CreateInvoiceResult =
  | { success: true; invoiceId: string; invoiceNo: string }
  | { success: false; error: string };

export async function createInvoiceAction(
  input: CreateInvoiceInput,
): Promise<CreateInvoiceResult> {
  const admin = await requireAdmin();

  const parsed = createInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data tagihan tidak valid.",
    };
  }

  const data = parsed.data;

  const client = await prisma.client.findUnique({
    where: { id: data.clientId },
    select: { id: true, name: true },
  });

  if (!client) {
    return { success: false, error: "Klien tidak ditemukan." };
  }

  // Validasi integritas lintas entitas: proyek harus milik klien yang dipilih
  if (data.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, clientId: data.clientId },
      select: { id: true },
    });
    if (!project) {
      return {
        success: false,
        error: "Proyek yang dipilih tidak sesuai dengan klien tersebut.",
      };
    }
  }

  // Validasi setiap subscriptionItemId milik klien yang dipilih
  const subIds = data.lines
    .map((l) => l.subscriptionItemId)
    .filter((id): id is string => Boolean(id));
  if (subIds.length > 0) {
    const validSubs = await prisma.subscriptionItem.count({
      where: {
        id: { in: subIds },
        project: { clientId: data.clientId },
      },
    });
    if (validSubs !== new Set(subIds).size) {
      return {
        success: false,
        error: "Item langganan tidak sesuai dengan klien yang dipilih.",
      };
    }
  }

  const totals = calculateInvoiceTotals({
    lines: data.lines.map((l) => ({
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      costSnapshotAmount: l.costSnapshotAmount,
    })),
    taxEnabled: data.taxEnabled,
    taxRatePercent: data.taxRatePercent,
  });

  try {
    const created = await prisma.$transaction(async (tx) => {
      const invoiceNo = await generateNextInvoiceNumber(tx, {
        issueDate: data.issueDate,
      });

      const linePayloads = data.lines.map((line) => {
        const qty = Math.max(1, Math.round(line.quantity));
        const unit = Math.max(0, Math.round(line.unitPrice));
        const cost = Math.max(0, Math.round(line.costSnapshotAmount));
        return {
          subscriptionItemId: line.subscriptionItemId || null,
          itemType: line.itemType,
          description: line.description,
          quantity: qty,
          unitPrice: unit,
          lineTotal: qty * unit,
          costSnapshotAmount: cost,
          billingCycle: line.billingCycle ?? null,
          periodStart: line.periodStart ? new Date(line.periodStart) : null,
          periodEnd: line.periodEnd ? new Date(line.periodEnd) : null,
          billingPeriodKey: line.billingPeriodKey || null,
        };
      });

      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          clientId: data.clientId,
          projectId: data.projectId,
          status: data.status,
          issueDate: data.issueDate,
          dueDate: data.dueDate,
          subtotalAmount: totals.subtotalAmount,
          taxEnabled: totals.taxEnabled,
          taxRatePercent: totals.taxRatePercent,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          totalCostAmount: totals.totalCostAmount,
          notes: data.notes || null,
          lineItems: {
            create: linePayloads,
          },
        },
        select: {
          id: true,
          invoiceNo: true,
          status: true,
          totalAmount: true,
        },
      });

      // Jika invoice langsung diterbitkan dan memuat item langganan, majukan nextBillingDate
      if (data.status === "UNPAID") {
        for (const line of data.lines) {
          if (line.subscriptionItemId && line.billingCycle) {
            const period = computeBillingPeriod(data.dueDate, line.billingCycle);
            await tx.subscriptionItem.updateMany({
              where: {
                id: line.subscriptionItemId,
                nextBillingDate: { lte: data.dueDate },
              },
              data: { nextBillingDate: period.nextBillingDate },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          actorUserId: admin.id,
          actorLabel: admin.email,
          action:
            data.status === "UNPAID"
              ? "INVOICE_CREATED_AND_ISSUED"
              : "INVOICE_DRAFT_CREATED",
          entityType: "Invoice",
          entityId: invoice.id,
          afterJson: {
            invoiceNo: invoice.invoiceNo,
            clientName: client.name,
            status: invoice.status,
            totalAmount: decimalToNumber(invoice.totalAmount),
            taxEnabled: totals.taxEnabled,
            taxRatePercent: totals.taxRatePercent,
            lineCount: linePayloads.length,
          },
        },
      });

      return invoice;
    });

    revalidatePath("/admin/tagihan");
    revalidatePath(`/admin/klien/${data.clientId}`);
    revalidatePath("/admin/audit");

    return {
      success: true,
      invoiceId: created.id,
      invoiceNo: created.invoiceNo,
    };
  } catch (error) {
    const prismaCode =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: string }).code
        : undefined;
    if (prismaCode === "P2002") {
      return {
        success: false,
        error:
          "Salah satu item langganan sudah pernah ditagihkan untuk periode yang sama.",
      };
    }
    throw error;
  }
}

export async function issueInvoiceAction(
  invoiceId: string,
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin();

  const existing = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, invoiceNo: true, status: true, clientId: true },
  });

  if (!existing) {
    return { success: false, error: "Invoice tidak ditemukan." };
  }

  if (existing.status !== "DRAFT") {
    return {
      success: false,
      error: "Hanya invoice berstatus Draf yang dapat diterbitkan.",
    };
  }

  await prisma.$transaction([
    prisma.invoice.update({
      where: { id: existing.id },
      data: { status: "UNPAID" },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INVOICE_ISSUED",
        entityType: "Invoice",
        entityId: existing.id,
        beforeJson: { invoiceNo: existing.invoiceNo, status: "DRAFT" },
        afterJson: { invoiceNo: existing.invoiceNo, status: "UNPAID" },
      },
    }),
  ]);

  revalidatePath("/admin/tagihan");
  revalidatePath(`/admin/tagihan/${existing.id}`);
  revalidatePath(`/admin/klien/${existing.clientId}`);
  revalidatePath("/admin/audit");
  return { success: true };
}

const voidInvoiceSchema = z.object({
  invoiceId: z.string().trim().min(1),
  voidReason: z
    .string()
    .trim()
    .min(5, "Alasan pembatalan wajib diisi minimal 5 karakter.")
    .max(500),
});

export async function voidInvoiceAction(input: {
  invoiceId: string;
  voidReason: string;
}): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin();

  const parsed = voidInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Alasan pembatalan tidak valid.",
    };
  }

  const existing = await prisma.invoice.findUnique({
    where: { id: parsed.data.invoiceId },
    select: { id: true, invoiceNo: true, status: true, clientId: true },
  });

  if (!existing) {
    return { success: false, error: "Invoice tidak ditemukan." };
  }

  if (existing.status === "PAID" || existing.status === "VOID") {
    return {
      success: false,
      error: "Invoice yang sudah lunas atau dibatalkan tidak dapat di-void.",
    };
  }

  await prisma.$transaction([
    prisma.invoice.update({
      where: { id: existing.id },
      data: {
        status: "VOID",
        voidReason: parsed.data.voidReason,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INVOICE_VOIDED",
        entityType: "Invoice",
        entityId: existing.id,
        beforeJson: { invoiceNo: existing.invoiceNo, status: existing.status },
        afterJson: {
          invoiceNo: existing.invoiceNo,
          status: "VOID",
          voidReason: parsed.data.voidReason,
        },
        reason: parsed.data.voidReason,
      },
    }),
  ]);

  revalidatePath("/admin/tagihan");
  revalidatePath(`/admin/tagihan/${existing.id}`);
  revalidatePath(`/admin/klien/${existing.clientId}`);
  revalidatePath("/admin/audit");
  return { success: true };
}

export async function runBillingCheckNowAction(): Promise<
  | { success: true; result: BillingCronResult }
  | { success: false; error: string }
> {
  const admin = await requireAdmin();

  try {
    const result = await runDailyBillingJob({
      actorUserId: admin.id,
      actorLabel: `${admin.email} (MANUAL_TRIGGER)`,
    });

    revalidatePath("/admin/tagihan");
    revalidatePath("/admin/audit");
    return { success: true, result };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal menjalankan pengecekan tagihan otomatis.",
    };
  }
}
