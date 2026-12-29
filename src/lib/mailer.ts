import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { NotificationTemplateType } from "@/generated/prisma/enums";
import { formatDateId, formatRupiah } from "@/lib/format";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

interface SendRawEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function getAppUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function getMailFrom(businessName: string): string {
  return (
    process.env.MAIL_FROM?.trim() || `${businessName} <noreply@kelolahub.local>`
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSlateEmailLayout(params: {
  businessName: string;
  heading: string;
  intro: string;
  rows: Array<{ label: string; value: string }>;
  note?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const rowsHtml = params.rows
    .map(
      (r) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #E2E8F0;color:#64748B;font-size:13px;">${escapeHtml(r.label)}</td>
        <td style="padding:8px 0;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-weight:600;text-align:right;font-family:'IBM Plex Mono',ui-monospace,monospace;">${escapeHtml(r.value)}</td>
      </tr>`,
    )
    .join("");

  const noteHtml = params.note
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;color:#334155;font-size:13px;line-height:1.5;">${escapeHtml(params.note)}</p>`
    : "";

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin-top:22px;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#6D28D9;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:6px;">${escapeHtml(params.ctaLabel)}</a>
        </div>`
      : "";

  return `<!doctype html>
<html lang="id">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#F8FAFC;font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:#0F172A;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
    <div style="padding:18px 24px;border-bottom:1px solid #E2E8F0;">
      <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:#6D28D9;margin-right:8px;vertical-align:middle;"></span>
      <span style="font-size:14px;font-weight:600;color:#0F172A;vertical-align:middle;">${escapeHtml(params.businessName)}</span>
    </div>
    <div style="padding:24px;">
      <h1 style="margin:0 0 8px;font-size:18px;font-weight:600;color:#0F172A;">${escapeHtml(params.heading)}</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">${escapeHtml(params.intro)}</p>
      <table style="width:100%;border-collapse:collapse;">
        ${rowsHtml}
      </table>
      ${noteHtml}
      ${ctaHtml}
    </div>
    <div style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
      Email otomatis dari ${escapeHtml(params.businessName)} · KelolaHub
    </div>
  </div>
</body>
</html>`;
}

/**
 * Mengirim email melalui adapter sesuai `MAIL_PROVIDER` (`resend` | `smtp` | `console`).
 */
export async function sendRawEmail(
  params: SendRawEmailParams,
  businessName = "KelolaHub Studio",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const provider = (process.env.MAIL_PROVIDER || "console").toLowerCase();
  const from = getMailFrom(businessName);

  try {
    if (provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY?.trim();
      if (!apiKey) {
        if (process.env.NODE_ENV !== "production") {
          console.info(
            `[MAIL_CONSOLE_FALLBACK] To: ${params.to} | Subject: ${params.subject}\n${params.text}`,
          );
          return { ok: true };
        }
        return { ok: false, error: "RESEND_API_KEY belum dikonfigurasi." };
      }

      const resend = new Resend(apiKey);
      const { error } = await resend.emails.send({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      });

      if (error) {
        return { ok: false, error: error.message || "Gagal mengirim via Resend." };
      }
      return { ok: true };
    }

    if (provider === "smtp") {
      const host = process.env.SMTP_HOST?.trim();
      const port = Number(process.env.SMTP_PORT || 587);
      const user = process.env.SMTP_USER?.trim();
      const pass = process.env.SMTP_PASS?.trim();

      if (!host) {
        if (process.env.NODE_ENV !== "production") {
          console.info(
            `[MAIL_CONSOLE_FALLBACK] To: ${params.to} | Subject: ${params.subject}\n${params.text}`,
          );
          return { ok: true };
        }
        return { ok: false, error: "SMTP_HOST belum dikonfigurasi." };
      }

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: user && pass ? { user, pass } : undefined,
      });

      await transporter.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });
      return { ok: true };
    }

    // Default development: console logger
    console.info(
      `[MAIL_CONSOLE] From: ${from} | To: ${params.to} | Subject: ${params.subject}\n${params.text}`,
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Gagal mengirim email.",
    };
  }
}

export type InvoiceEmailTemplateType = Exclude<
  NotificationTemplateType,
  "INTERNAL_RENEWAL"
>;

/**
 * Mengirim notifikasi email terkait invoice secara best-effort dan selalu
 * mencatat hasilnya ke `NotificationLog` (`SENT` atau `FAILED`).
 */
export async function sendInvoiceNotificationEmail(params: {
  invoiceId: string;
  templateType: InvoiceEmailTemplateType;
  rejectionReason?: string | null;
  statusReason?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const [invoice, settings] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id: params.invoiceId },
      select: {
        id: true,
        invoiceNo: true,
        dueDate: true,
        paidAt: true,
        totalAmount: true,
        clientId: true,
        client: {
          select: { name: true, picName: true, email: true },
        },
        project: { select: { name: true } },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: { businessName: true },
    }),
  ]);

  if (!invoice) {
    return { ok: false, error: "Invoice tidak ditemukan." };
  }

  const businessName = settings?.businessName || "KelolaHub Studio";
  const appUrl = getAppUrl();
  const totalFormatted = formatRupiah(decimalToNumber(invoice.totalAmount));
  const dueFormatted = formatDateId(invoice.dueDate);
  const portalUrl =
    params.templateType === "PAYMENT_APPROVED"
      ? `${appUrl}/invoice/${invoice.id}/print`
      : `${appUrl}/portal/tagihan/${invoice.id}`;

  let subject = `Tagihan ${invoice.invoiceNo} — ${businessName}`;
  let heading = `Tagihan ${invoice.invoiceNo}`;
  let intro = `Halo ${invoice.client.name}, berikut informasi tagihan layanan Anda.`;
  let note: string | undefined;
  let ctaLabel = "Lihat Tagihan di Portal";

  switch (params.templateType) {
    case "INVOICE_ISSUED":
      subject = `Tagihan Baru ${invoice.invoiceNo} (${totalFormatted})`;
      heading = "Tagihan Baru Telah Terbit";
      intro = `Halo ${invoice.client.name}, invoice baru untuk layanan Anda telah diterbitkan.`;
      break;
    case "REMINDER_H14":
      subject = `Pengingat Tagihan ${invoice.invoiceNo} — Jatuh Tempo ${dueFormatted}`;
      heading = "Pengingat Tagihan (H-14)";
      intro = `Halo ${invoice.client.name}, pengingat santai untuk tagihan yang akan jatuh tempo dalam 14 hari.`;
      break;
    case "REMINDER_H7":
      subject = `Pengingat Tagihan ${invoice.invoiceNo} — 7 Hari Menuju Jatuh Tempo`;
      heading = "Pengingat Tagihan (H-7)";
      intro = `Halo ${invoice.client.name}, tagihan Anda akan jatuh tempo dalam 7 hari.`;
      break;
    case "REMINDER_H3":
      subject = `Prioritas: Tagihan ${invoice.invoiceNo} Jatuh Tempo 3 Hari Lagi`;
      heading = "Pengingat Prioritas (H-3)";
      intro = `Halo ${invoice.client.name}, tagihan Anda akan jatuh tempo dalam 3 hari. Mohon selesaikan pembayaran sebelum masa tenggang berakhir.`;
      break;
    case "GRACE_PERIOD":
      subject = `Masa Tenggang: Tagihan ${invoice.invoiceNo} Melewati Jatuh Tempo`;
      heading = "Layanan Memasuki Masa Tenggang";
      intro = `Halo ${invoice.client.name}, tagihan Anda telah melewati tanggal jatuh tempo. Mohon lakukan pembayaran agar layanan tetap berjalan lancar.`;
      break;
    case "SUSPENDED":
      subject = `Pemberitahuan Penangguhan Sementara — ${invoice.invoiceNo}`;
      heading = "Layanan Ditangguhkan Sementara";
      intro = `Halo ${invoice.client.name}, layanan Anda untuk sementara ditangguhkan.${params.statusReason ? ` Alasan: ${params.statusReason}` : ""}`;
      note =
        "Seluruh data aplikasi Anda tetap tersimpan aman dan tidak dihapus. Layanan akan langsung diaktifkan kembali setelah pembayaran terverifikasi.";
      break;
    case "PAYMENT_APPROVED":
      subject = `Pembayaran Diterima — Kuitansi ${invoice.invoiceNo}`;
      heading = "Pembayaran Lunas Terverifikasi";
      intro = `Terima kasih ${invoice.client.name}, pembayaran untuk tagihan ${invoice.invoiceNo} telah kami terima dan berstatus Lunas.`;
      ctaLabel = "Lihat / Unduh Kuitansi PDF";
      break;
    case "PAYMENT_REJECTED":
      subject = `Perlu Perbaikan Bukti Transfer — ${invoice.invoiceNo}`;
      heading = "Bukti Transfer Perlu Diunggah Ulang";
      intro = `Halo ${invoice.client.name}, bukti transfer untuk tagihan ${invoice.invoiceNo} belum dapat kami verifikasi.`;
      note = params.rejectionReason
        ? `Catatan tim: ${params.rejectionReason}`
        : "Mohon unggah ulang bukti transfer yang sesuai melalui Portal Klien.";
      ctaLabel = "Unggah Ulang Bukti Transfer";
      break;
  }

  const rows = [
    { label: "Nomor Invoice", value: invoice.invoiceNo },
    { label: "Layanan", value: invoice.project?.name || "Layanan KelolaHub" },
    { label: "Total Tagihan", value: totalFormatted },
    { label: "Jatuh Tempo", value: dueFormatted },
  ];

  const html = renderSlateEmailLayout({
    businessName,
    heading,
    intro,
    rows,
    note,
    ctaLabel,
    ctaUrl: portalUrl,
  });

  const text = `${heading}\n${intro}\n\nNo. Invoice: ${invoice.invoiceNo}\nTotal: ${totalFormatted}\nJatuh Tempo: ${dueFormatted}\n${note ? `\n${note}\n` : ""}\nTautan: ${portalUrl}`;

  const result = await sendRawEmail(
    {
      to: invoice.client.email,
      subject,
      html,
      text,
    },
    businessName,
  );

  await prisma.notificationLog.create({
    data: {
      invoiceId: invoice.id,
      clientId: invoice.clientId,
      channel: "EMAIL",
      templateType: params.templateType,
      recipient: invoice.client.email,
      subject,
      status: result.ok ? "SENT" : "FAILED",
      errorMessage: result.ok ? null : result.error,
    },
  });

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/**
 * Mengirim ringkasan internal ke email admin apabila ada VPS/Domain
 * milik tim yang perlu diperpanjang dalam <= 14 hari.
 */
export async function sendInternalInfraRenewalEmail(params: {
  assets: Array<{
    label: string;
    provider: string;
    costAmount: number;
    renewalDate: Date;
  }>;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.assets.length === 0) {
    return { ok: true };
  }

  const [settings, fallbackAdmin, fallbackClient] = await Promise.all([
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: { businessName: true, businessEmail: true },
    }),
    prisma.user.findFirst({
      where: { role: "ADMIN", isActive: true },
      select: { email: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.client.findFirst({
      select: { id: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const recipient = settings?.businessEmail?.trim() || fallbackAdmin?.email;
  if (!recipient) {
    return { ok: false, error: "Email admin tujuan tidak ditemukan." };
  }

  const businessName = settings?.businessName || "KelolaHub Studio";
  const subject = `[Internal] ${params.assets.length} Aset Infrastruktur Perlu Diperpanjang ≤ 14 Hari`;
  const totalCost = params.assets.reduce((sum, a) => sum + a.costAmount, 0);

  const html = renderSlateEmailLayout({
    businessName,
    heading: "Pengingat Perpanjangan Infrastruktur Internal",
    intro: `Terdapat ${params.assets.length} aset VPS/Domain yang akan jatuh tempo dalam 14 hari ke depan.`,
    rows: [
      ...params.assets.map((a) => ({
        label: `${a.label} (${a.provider}) · ${formatDateId(a.renewalDate)}`,
        value: formatRupiah(a.costAmount),
      })),
      { label: "Total Estimasi Modal", value: formatRupiah(totalCost) },
    ],
    ctaLabel: "Buka Inventaris Infrastruktur",
    ctaUrl: `${getAppUrl()}/admin/infrastruktur`,
  });

  const text = `Pengingat Perpanjangan Infrastruktur Internal (${params.assets.length} aset, total ${formatRupiah(totalCost)}):\n${params.assets.map((a) => `- ${a.label} (${a.provider}): ${formatRupiah(a.costAmount)} pada ${formatDateId(a.renewalDate)}`).join("\n")}`;

  const result = await sendRawEmail({ to: recipient, subject, html, text }, businessName);

  if (fallbackClient) {
    await prisma.notificationLog.create({
      data: {
        invoiceId: null,
        clientId: fallbackClient.id,
        channel: "EMAIL",
        templateType: "INTERNAL_RENEWAL",
        recipient,
        subject,
        status: result.ok ? "SENT" : "FAILED",
        errorMessage: result.ok ? null : result.error,
      },
    });
  }

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}
