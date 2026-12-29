import type { NotificationTemplateType } from "@/generated/prisma/enums";
import {
  formatDateId,
  formatRupiah,
  normalizeWhatsappNumber,
} from "@/lib/format";

export type WhatsappInvoiceTemplateType = Exclude<
  NotificationTemplateType,
  "INTERNAL_RENEWAL"
>;

export interface BuildWhatsappInvoiceLinkParams {
  phone: string;
  templateType: WhatsappInvoiceTemplateType;
  clientName: string;
  projectName?: string | null;
  invoiceNo: string;
  amount: number;
  dueDate: Date | string;
  portalUrl: string;
  rejectionReason?: string | null;
  statusReason?: string | null;
  businessName?: string;
}

export function buildWhatsappMessage(
  params: BuildWhatsappInvoiceLinkParams,
): string {
  const {
    templateType,
    clientName,
    projectName,
    invoiceNo,
    amount,
    dueDate,
    portalUrl,
    rejectionReason,
    statusReason,
    businessName = "Tim KelolaHub",
  } = params;

  const nominal = formatRupiah(amount);
  const dueText = formatDateId(dueDate);
  const projectLabel = projectName ? ` (${projectName})` : "";

  switch (templateType) {
    case "INVOICE_ISSUED":
      return [
        `Halo ${clientName},`,
        `Tagihan baru *${invoiceNo}* untuk layanan${projectLabel} telah terbit sebesar *${nominal}* dengan jatuh tempo *${dueText}*.`,
        `Rincian tagihan & instruksi transfer dapat dilihat di Portal Klien:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");

    case "REMINDER_H14":
      return [
        `Halo ${clientName},`,
        `Pengingat santai untuk tagihan *${invoiceNo}*${projectLabel} sebesar *${nominal}* yang akan jatuh tempo pada *${dueText}* (14 hari lagi).`,
        `Detail tagihan & unggah bukti transfer tersedia di:`,
        portalUrl,
        `Terima kasih atas kerja samanya, ${businessName}.`,
      ].join("\n\n");

    case "REMINDER_H7":
      return [
        `Halo ${clientName},`,
        `Mengingatkan kembali tagihan *${invoiceNo}*${projectLabel} sebesar *${nominal}* dengan jatuh tempo *${dueText}* (7 hari lagi).`,
        `Pembayaran dan unggah bukti transfer dapat dilakukan melalui:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");

    case "REMINDER_H3":
      return [
        `Halo ${clientName},`,
        `Pengingat prioritas: tagihan *${invoiceNo}*${projectLabel} sebesar *${nominal}* jatuh tempo dalam 3 hari (*${dueText}*).`,
        `Mohon selesaikan pembayaran sebelum berakhirnya masa tenggang agar layanan tetap berjalan tanpa kendala. Tautan tagihan:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");

    case "GRACE_PERIOD":
      return [
        `Halo ${clientName},`,
        `Layanan${projectLabel} saat ini memasuki *Masa Tenggang* karena tagihan *${invoiceNo}* sebesar *${nominal}* telah melewati jatuh tempo (*${dueText}*).`,
        `Mohon lakukan pembayaran dan unggah bukti transfer melalui tautan berikut agar layanan tetap aktif:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");

    case "SUSPENDED":
      return [
        `Halo ${clientName},`,
        `Layanan${projectLabel} saat ini *ditangguhkan sementara*${statusReason ? ` (${statusReason})` : ` karena tagihan *${invoiceNo}* sebesar *${nominal}* melewati masa tenggang`}.`,
        `Kami pastikan seluruh data aplikasi Anda tetap tersimpan aman dan tidak dihapus. Layanan akan segera diaktifkan kembali setelah pembayaran terverifikasi melalui:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");

    case "PAYMENT_APPROVED":
      return [
        `Halo ${clientName},`,
        `Terima kasih! Pembayaran untuk tagihan *${invoiceNo}*${projectLabel} sebesar *${nominal}* telah kami terima dan berstatus *Lunas*.`,
        `Kuitansi resmi PDF dapat dilihat dan diunduh melalui tautan berikut:`,
        portalUrl,
        `Salam hangat, ${businessName}.`,
      ].join("\n\n");

    case "PAYMENT_REJECTED":
      return [
        `Halo ${clientName},`,
        `Bukti transfer untuk tagihan *${invoiceNo}*${projectLabel} belum dapat kami verifikasi${rejectionReason ? ` dengan catatan: "${rejectionReason}"` : ""}.`,
        `Mohon unggah ulang bukti transfer yang sesuai melalui Portal Klien:`,
        portalUrl,
        `Terima kasih, ${businessName}.`,
      ].join("\n\n");
  }
}

/**
 * Membangun tautan `https://wa.me/{phone}?text=...` siap kirim dengan normalisasi
 * nomor Indonesia (`08xx` -> `628xx`).
 */
export function buildWhatsappInvoiceLink(
  params: BuildWhatsappInvoiceLinkParams,
): { url: string; normalizedPhone: string; message: string } {
  const normalizedPhone = normalizeWhatsappNumber(params.phone);
  const message = buildWhatsappMessage(params);
  const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  return { url, normalizedPhone, message };
}
