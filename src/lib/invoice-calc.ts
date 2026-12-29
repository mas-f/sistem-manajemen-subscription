import type { BillingCycle, InvoiceStatus } from "@/generated/prisma/enums";
import { isInvoiceOverdue } from "@/lib/money";

export interface InvoiceCalcLineInput {
  quantity: number;
  unitPrice: number;
  costSnapshotAmount: number;
}

export interface InvoiceCalcResult {
  subtotalAmount: number;
  taxEnabled: boolean;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
  totalCostAmount: number;
  /** Margin kotor = subtotalAmount - totalCostAmount (PPN tidak pernah dihitung sebagai margin). */
  estimatedGrossMargin: number;
}

/**
 * Pure function untuk kalkulasi keuangan invoice secara terpusat.
 * Seluruh nilai Rupiah dibulatkan ke bilangan bulat IDR.
 */
export function calculateInvoiceTotals(params: {
  lines: InvoiceCalcLineInput[];
  taxEnabled: boolean;
  taxRatePercent: number;
}): InvoiceCalcResult {
  const subtotalAmount = params.lines.reduce((acc, line) => {
    const qty = Math.max(1, Math.round(line.quantity));
    const unit = Math.max(0, Math.round(line.unitPrice));
    return acc + qty * unit;
  }, 0);

  const totalCostAmount = params.lines.reduce((acc, line) => {
    const cost = Math.max(0, Math.round(line.costSnapshotAmount));
    return acc + cost;
  }, 0);

  const safeTaxRate = params.taxEnabled
    ? Math.max(0, Math.min(100, Number(params.taxRatePercent) || 0))
    : 0;

  const taxAmount = params.taxEnabled
    ? Math.round((subtotalAmount * safeTaxRate) / 100)
    : 0;

  const totalAmount = subtotalAmount + taxAmount;
  const estimatedGrossMargin = subtotalAmount - totalCostAmount;

  return {
    subtotalAmount,
    taxEnabled: params.taxEnabled,
    taxRatePercent: safeTaxRate,
    taxAmount,
    totalAmount,
    totalCostAmount,
    estimatedGrossMargin,
  };
}

export interface BillingPeriodInfo {
  billingPeriodKey: string;
  periodStart: Date;
  periodEnd: Date;
  nextBillingDate: Date;
}

/**
 * Menghitung `billingPeriodKey` idempoten (WIB / Asia/Jakarta) serta periode
 * layanan berdasarkan `dueDate` dan `billingCycle`.
 *
 * Contoh key:
 * - MONTHLY    -> `2026-12`
 * - QUARTERLY  -> `2026-Q4`
 * - SEMIANNUAL -> `2026-H2`
 * - ANNUAL     -> `2026`
 */
export function computeBillingPeriod(
  dueDate: Date,
  billingCycle: BillingCycle,
): BillingPeriodInfo {
  const jakartaParts = getJakartaDateParts(dueDate);
  const year = jakartaParts.year;
  const month = jakartaParts.month; // 1..12

  let billingPeriodKey: string;
  let monthsToAdd: number;

  switch (billingCycle) {
    case "MONTHLY": {
      billingPeriodKey = `${year}-${String(month).padStart(2, "0")}`;
      monthsToAdd = 1;
      break;
    }
    case "QUARTERLY": {
      const quarter = Math.ceil(month / 3);
      billingPeriodKey = `${year}-Q${quarter}`;
      monthsToAdd = 3;
      break;
    }
    case "SEMIANNUAL": {
      const half = month <= 6 ? 1 : 2;
      billingPeriodKey = `${year}-H${half}`;
      monthsToAdd = 6;
      break;
    }
    case "ANNUAL": {
      billingPeriodKey = `${year}`;
      monthsToAdd = 12;
      break;
    }
  }

  const periodStart = new Date(dueDate);
  const nextBillingDate = addMonthsSafe(dueDate, monthsToAdd);
  const periodEnd = new Date(nextBillingDate);
  periodEnd.setDate(periodEnd.getDate() - 1);

  return {
    billingPeriodKey,
    periodStart,
    periodEnd,
    nextBillingDate,
  };
}

export function addMonthsSafe(date: Date, months: number): Date {
  const result = new Date(date);
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

export function getJakartaDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dateKey: string;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dateKey = formatter.format(date); // YYYY-MM-DD
  const [y, m, d] = dateKey.split("-").map(Number);
  return {
    year: y,
    month: m,
    day: d,
    dateKey,
  };
}

export type DisplayInvoiceStatus =
  | "DRAFT"
  | "UNPAID"
  | "OVERDUE"
  | "WAITING_VERIFICATION"
  | "PAID"
  | "VOID";

export const INVOICE_STATUS_LABELS: Record<DisplayInvoiceStatus, string> = {
  DRAFT: "Draf",
  UNPAID: "Belum Bayar",
  OVERDUE: "Jatuh Tempo",
  WAITING_VERIFICATION: "Menunggu Verifikasi",
  PAID: "Lunas",
  VOID: "Dibatalkan",
};

export function getDisplayInvoiceStatus(
  status: InvoiceStatus,
  dueDate: Date | string,
  referenceDate: Date = new Date(),
): DisplayInvoiceStatus {
  if (isInvoiceOverdue(status, dueDate, referenceDate)) {
    return "OVERDUE";
  }
  return status;
}
