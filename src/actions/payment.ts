"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { BILLING_CYCLE_MONTHS } from "@/lib/billing-cycle";
import { addMonthsSafe } from "@/lib/invoice-calc";
import { sendInvoiceNotificationEmail } from "@/lib/mailer";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const confirmPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1),
  paymentFeeAmount: z.coerce
    .number()
    .min(0, "Biaya transfer/gateway tidak boleh negatif.")
    .default(0),
  autoReactivateProject: z.boolean().default(true),
});

export type ConfirmPaymentResult =
  | { success: true; reactivatedProjectName?: string | null }
  | { success: false; error: string };

/**
 * Konfirmasi Lunas (1 Klik) secara atomik dalam satu `prisma.$transaction`:
 * 1. Validasi status WAITING_VERIFICATION atau UNPAID (mendukung transfer via WA).
 * 2. Tandai Invoice PAID + PaymentProof PENDING -> APPROVED + simpan paymentFeeAmount.
 * 3. Majukan `SubscriptionItem.nextBillingDate` untuk item berulang (abaikan ADDON_FEATURE/CUSTOM).
 * 4. Aktifkan kembali proyek jika sebelumnya GRACE_PERIOD/SUSPENDED & tidak ada invoice jatuh tempo lain.
 * 5. Catat seluruh perubahan ke `AuditLog`.
 */
export async function confirmInvoicePaidAction(input: {
  invoiceId: string;
  paymentFeeAmount?: number;
  autoReactivateProject?: boolean;
}): Promise<ConfirmPaymentResult> {
  const admin = await requireAdmin();

  const parsed = confirmPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data konfirmasi pembayaran tidak valid.",
    };
  }

  const { invoiceId, paymentFeeAmount, autoReactivateProject } = parsed.data;
  const roundedFee = Math.round(paymentFeeAmount);
  const now = new Date();

  const txResult = await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            serviceStatus: true,
            statusReason: true,
          },
        },
        lineItems: {
          include: {
            subscriptionItem: {
              select: {
                id: true,
                billingCycle: true,
                nextBillingDate: true,
              },
            },
          },
        },
        paymentProofs: {
          where: { status: "PENDING" },
          select: { id: true },
        },
      },
    });

    if (!invoice) {
      return { ok: false as const, error: "Invoice tidak ditemukan." };
    }

    if (
      invoice.status !== "WAITING_VERIFICATION" &&
      invoice.status !== "UNPAID"
    ) {
      return {
        ok: false as const,
        error:
          "Hanya invoice berstatus Menunggu Verifikasi atau Belum Bayar yang dapat dikonfirmasi lunas.",
      };
    }

    // 1. Update Invoice -> PAID secara atomik (tahan double-click / race condition)
    const updatedInvoice = await tx.invoice.updateMany({
      where: {
        id: invoice.id,
        status: { in: ["WAITING_VERIFICATION", "UNPAID"] },
      },
      data: {
        status: "PAID",
        paidAt: now,
        verifiedById: admin.id,
        paymentFeeAmount: roundedFee,
      },
    });

    if (updatedInvoice.count !== 1) {
      return {
        ok: false as const,
        error:
          "Invoice sudah diproses sebelumnya atau statusnya telah berubah.",
      };
    }

    // 2. Tandai seluruh PaymentProof PENDING menjadi APPROVED
    if (invoice.paymentProofs.length > 0) {
      await tx.paymentProof.updateMany({
        where: {
          invoiceId: invoice.id,
          status: "PENDING",
        },
        data: {
          status: "APPROVED",
          reviewedById: admin.id,
          reviewedAt: now,
        },
      });
    }

    // 3. Majukan nextBillingDate khusus item berulang (abaikan ADDON_FEATURE & CUSTOM)
    const advancedSubscriptions: Array<{
      subscriptionItemId: string;
      previousNextBillingDate: string;
      newNextBillingDate: string;
    }> = [];

    for (const line of invoice.lineItems) {
      if (
        !line.subscriptionItemId ||
        !line.subscriptionItem ||
        line.itemType === "ADDON_FEATURE" ||
        line.itemType === "CUSTOM"
      ) {
        continue;
      }

      const sub = line.subscriptionItem;
      const cycleMonths = BILLING_CYCLE_MONTHS[sub.billingCycle] || 1;
      const boundaryDate = line.periodEnd ?? invoice.dueDate;

      // Hindari double-advance jika cron/penerbitan sudah memajukan tanggal melewati periode ini
      if (sub.nextBillingDate.getTime() <= boundaryDate.getTime()) {
        const nextDate = addMonthsSafe(sub.nextBillingDate, cycleMonths);
        await tx.subscriptionItem.update({
          where: { id: sub.id },
          data: { nextBillingDate: nextDate },
        });
        advancedSubscriptions.push({
          subscriptionItemId: sub.id,
          previousNextBillingDate: sub.nextBillingDate.toISOString(),
          newNextBillingDate: nextDate.toISOString(),
        });
      }
    }

    // 4. Reaktivasi otomatis proyek jika memenuhi syarat
    let reactivatedProjectName: string | null = null;
    if (
      autoReactivateProject &&
      invoice.project &&
      (invoice.project.serviceStatus === "GRACE_PERIOD" ||
        invoice.project.serviceStatus === "SUSPENDED")
    ) {
      const otherOverdueCount = await tx.invoice.count({
        where: {
          id: { not: invoice.id },
          projectId: invoice.project.id,
          status: "UNPAID",
          dueDate: { lt: now },
        },
      });

      if (otherOverdueCount === 0) {
        const reactivateReason = `Layanan diaktifkan kembali otomatis setelah pelunasan invoice ${invoice.invoiceNo}.`;
        await tx.project.update({
          where: { id: invoice.project.id },
          data: {
            serviceStatus: "ACTIVE",
            statusReason: reactivateReason,
            statusUpdatedAt: now,
          },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: admin.id,
            actorLabel: admin.email,
            action: "PROJECT_SERVICE_AUTO_REACTIVATED",
            entityType: "Project",
            entityId: invoice.project.id,
            beforeJson: {
              projectName: invoice.project.name,
              serviceStatus: invoice.project.serviceStatus,
              statusReason: invoice.project.statusReason,
            },
            afterJson: {
              projectName: invoice.project.name,
              serviceStatus: "ACTIVE",
              statusReason: reactivateReason,
            },
            reason: reactivateReason,
          },
        });

        reactivatedProjectName = invoice.project.name;
      }
    }

    // 5. Catat konfirmasi pembayaran ke AuditLog
    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INVOICE_PAYMENT_CONFIRMED",
        entityType: "Invoice",
        entityId: invoice.id,
        beforeJson: {
          invoiceNo: invoice.invoiceNo,
          status: invoice.status,
        },
        afterJson: {
          invoiceNo: invoice.invoiceNo,
          status: "PAID",
          totalAmount: decimalToNumber(invoice.totalAmount),
          paymentFeeAmount: roundedFee,
          approvedProofCount: invoice.paymentProofs.length,
          advancedSubscriptionsCount: advancedSubscriptions.length,
          reactivatedProjectName,
        },
      },
    });

    return {
      ok: true as const,
      clientId: invoice.clientId,
      reactivatedProjectName,
    };
  });

  if (!txResult.ok) {
    return { success: false, error: txResult.error };
  }

  // Best-effort: kirim email kuitansi lunas (kegagalan email tidak membatalkan transaksi)
  try {
    await sendInvoiceNotificationEmail({
      invoiceId,
      templateType: "PAYMENT_APPROVED",
    });
  } catch {
    // Tercatat di NotificationLog jika gagal
  }

  revalidatePath("/admin/tagihan");
  revalidatePath(`/admin/tagihan/${invoiceId}`);
  revalidatePath(`/admin/klien/${txResult.clientId}`);
  revalidatePath("/admin/audit");
  revalidatePath("/admin/notifikasi");
  revalidatePath("/portal");
  revalidatePath("/portal/tagihan");
  revalidatePath(`/portal/tagihan/${invoiceId}`);
  revalidatePath("/portal/layanan");

  return {
    success: true,
    reactivatedProjectName: txResult.reactivatedProjectName,
  };
}

const rejectProofSchema = z.object({
  invoiceId: z.string().trim().min(1),
  proofId: z.string().trim().min(1),
  rejectionReason: z
    .string()
    .trim()
    .min(5, "Alasan penolakan wajib diisi minimal 5 karakter.")
    .max(500),
});

export async function rejectPaymentProofAction(input: {
  invoiceId: string;
  proofId: string;
  rejectionReason: string;
}): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin();

  const parsed = rejectProofSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Alasan penolakan tidak valid.",
    };
  }

  const { invoiceId, proofId, rejectionReason } = parsed.data;
  const now = new Date();

  const proof = await prisma.paymentProof.findFirst({
    where: {
      id: proofId,
      invoiceId,
    },
    include: {
      invoice: {
        select: { id: true, invoiceNo: true, status: true, clientId: true },
      },
    },
  });

  if (!proof) {
    return { success: false, error: "Bukti transfer tidak ditemukan." };
  }

  if (proof.status !== "PENDING") {
    return {
      success: false,
      error: "Bukti transfer ini sudah pernah diproses sebelumnya.",
    };
  }

  const rejected = await prisma.$transaction(async (tx) => {
    const updatedProof = await tx.paymentProof.updateMany({
      where: { id: proof.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        rejectionReason,
        reviewedById: admin.id,
        reviewedAt: now,
      },
    });

    if (updatedProof.count !== 1) {
      return false;
    }

    await tx.invoice.updateMany({
      where: {
        id: proof.invoice.id,
        status: "WAITING_VERIFICATION",
      },
      data: { status: "UNPAID" },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "PAYMENT_PROOF_REJECTED",
        entityType: "PaymentProof",
        entityId: proof.id,
        beforeJson: {
          invoiceNo: proof.invoice.invoiceNo,
          proofStatus: proof.status,
          invoiceStatus: proof.invoice.status,
        },
        afterJson: {
          invoiceNo: proof.invoice.invoiceNo,
          proofStatus: "REJECTED",
          invoiceStatus: "UNPAID",
        },
        reason: rejectionReason,
      },
    });

    return true;
  });

  if (!rejected) {
    return {
      success: false,
      error: "Bukti transfer ini sudah pernah diproses sebelumnya.",
    };
  }

  // Best-effort: kirim email alasan penolakan bukti transfer
  try {
    await sendInvoiceNotificationEmail({
      invoiceId,
      templateType: "PAYMENT_REJECTED",
      rejectionReason,
    });
  } catch {
    // Best-effort
  }

  revalidatePath("/admin/tagihan");
  revalidatePath(`/admin/tagihan/${invoiceId}`);
  revalidatePath("/admin/audit");
  revalidatePath("/admin/notifikasi");
  revalidatePath("/portal");
  revalidatePath("/portal/tagihan");
  revalidatePath(`/portal/tagihan/${invoiceId}`);

  return { success: true };
}
