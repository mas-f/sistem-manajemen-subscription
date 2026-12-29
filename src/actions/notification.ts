"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-guard";
import {
  sendInvoiceNotificationEmail,
  type InvoiceEmailTemplateType,
} from "@/lib/mailer";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import {
  buildWhatsappInvoiceLink,
  type WhatsappInvoiceTemplateType,
} from "@/lib/whatsapp";

function getAppUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/**
 * Menghasilkan tautan `wa.me/...` siap kirim sekaligus mencatat ke `NotificationLog`
 * bertipe `WHATSAPP_LINK` dengan status `GENERATED`.
 */
export async function generateWhatsappInvoiceLinkAction(input: {
  invoiceId: string;
  templateType: WhatsappInvoiceTemplateType;
}): Promise<
  | { success: true; url: string }
  | { success: false; error: string }
> {
  await requireAdmin();

  const [invoice, settings] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id: input.invoiceId },
      select: {
        id: true,
        invoiceNo: true,
        dueDate: true,
        totalAmount: true,
        clientId: true,
        client: {
          select: { name: true, whatsapp: true },
        },
        project: {
          select: { name: true, statusReason: true },
        },
        paymentProofs: {
          where: { status: "REJECTED" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { rejectionReason: true },
        },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: { businessName: true },
    }),
  ]);

  if (!invoice) {
    return { success: false, error: "Invoice tidak ditemukan." };
  }

  const appUrl = getAppUrl();
  const portalUrl =
    input.templateType === "PAYMENT_APPROVED"
      ? `${appUrl}/invoice/${invoice.id}/print`
      : `${appUrl}/portal/tagihan/${invoice.id}`;

  const { url, normalizedPhone } = buildWhatsappInvoiceLink({
    phone: invoice.client.whatsapp,
    templateType: input.templateType,
    clientName: invoice.client.name,
    projectName: invoice.project?.name ?? null,
    invoiceNo: invoice.invoiceNo,
    amount: decimalToNumber(invoice.totalAmount),
    dueDate: invoice.dueDate,
    portalUrl,
    rejectionReason: invoice.paymentProofs[0]?.rejectionReason ?? null,
    statusReason: invoice.project?.statusReason ?? null,
    businessName: settings?.businessName || "Tim KelolaHub",
  });

  await prisma.notificationLog.create({
    data: {
      invoiceId: invoice.id,
      clientId: invoice.clientId,
      channel: "WHATSAPP_LINK",
      templateType: input.templateType,
      recipient: normalizedPhone,
      subject: `WA ${input.templateType} — ${invoice.invoiceNo}`,
      status: "GENERATED",
    },
  });

  revalidatePath(`/admin/tagihan/${invoice.id}`);
  revalidatePath("/admin/notifikasi");

  return { success: true, url };
}

/**
 * Mengirim email notifikasi invoice secara manual dari panel admin.
 */
export async function sendManualInvoiceEmailAction(input: {
  invoiceId: string;
  templateType: InvoiceEmailTemplateType;
}): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  const res = await sendInvoiceNotificationEmail({
    invoiceId: input.invoiceId,
    templateType: input.templateType,
  });

  revalidatePath(`/admin/tagihan/${input.invoiceId}`);
  revalidatePath("/admin/notifikasi");

  return res.ok
    ? { success: true }
    : { success: false, error: res.error ?? "Gagal mengirim email." };
}

/**
 * Kirim ulang email untuk log notifikasi yang berstatus `FAILED`.
 */
export async function resendFailedNotificationAction(
  logId: string,
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  const log = await prisma.notificationLog.findUnique({
    where: { id: logId },
    select: {
      id: true,
      invoiceId: true,
      channel: true,
      templateType: true,
      status: true,
    },
  });

  if (!log || log.channel !== "EMAIL") {
    return { success: false, error: "Log email tidak ditemukan." };
  }

  if (!log.invoiceId || log.templateType === "INTERNAL_RENEWAL") {
    return {
      success: false,
      error: "Kirim ulang hanya didukung untuk notifikasi email invoice.",
    };
  }

  const res = await sendInvoiceNotificationEmail({
    invoiceId: log.invoiceId,
    templateType: log.templateType,
  });

  revalidatePath("/admin/notifikasi");
  revalidatePath(`/admin/tagihan/${log.invoiceId}`);

  return res.ok
    ? { success: true }
    : { success: false, error: res.error ?? "Gagal mengirim ulang email." };
}
