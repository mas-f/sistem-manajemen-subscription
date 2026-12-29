import type { Prisma } from "@/generated/prisma/client";
import { getJakartaDateParts } from "@/lib/invoice-calc";

/**
 * Menghasilkan nomor invoice berurutan secara atomik di dalam `prisma.$transaction`
 * menggunakan tabel `InvoiceSequence` per tahun (WIB).
 * Format: `{invoicePrefix}-{YYYY}-{0001}` (contoh: `INV-2026-0001`).
 */
export async function generateNextInvoiceNumber(
  tx: Prisma.TransactionClient,
  options?: {
    prefix?: string;
    issueDate?: Date;
  },
): Promise<string> {
  const issueDate = options?.issueDate ?? new Date();
  const { year } = getJakartaDateParts(issueDate);

  let prefix = options?.prefix?.trim().toUpperCase();
  if (!prefix) {
    const settings = await tx.appSettings.findUnique({
      where: { id: "default" },
      select: { invoicePrefix: true },
    });
    prefix = settings?.invoicePrefix?.trim().toUpperCase() || "INV";
  }

  const seq = await tx.invoiceSequence.upsert({
    where: { year },
    create: { year, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
    select: { lastNumber: true },
  });

  const padded = String(seq.lastNumber).padStart(4, "0");
  return `${prefix}-${year}-${padded}`;
}
