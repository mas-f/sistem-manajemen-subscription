/**
 * Helper serialisasi nominal Rupiah (Decimal(15, 0) di Prisma) dan persentase
 * pajak (Decimal(5, 2)) pada boundary server -> Client Component / JSON.
 */

type DecimalLike =
  | number
  | string
  | bigint
  | { toNumber(): number; toString(): string }
  | null
  | undefined;

export function decimalToNumber(value: DecimalLike, fallback = 0): number {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "bigint") {
    return Number(value);
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  if (typeof value === "object" && typeof value.toNumber === "function") {
    const parsed = value.toNumber();
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function decimalToNullableNumber(value: DecimalLike): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = decimalToNumber(value, Number.NaN);
  return Number.isFinite(num) ? num : null;
}

/**
 * Hitung apakah invoice berstatus OVERDUE secara dinamis agar tidak terjadi
 * desinkronisasi state di database.
 */
export function isInvoiceOverdue(
  status: string,
  dueDate: Date | string,
  referenceDate: Date = new Date(),
): boolean {
  if (status !== "UNPAID") {
    return false;
  }
  const due = dueDate instanceof Date ? dueDate : new Date(dueDate);
  if (Number.isNaN(due.getTime())) {
    return false;
  }
  return due.getTime() < referenceDate.getTime();
}
