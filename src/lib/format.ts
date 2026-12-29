const DEFAULT_TIMEZONE = "Asia/Jakarta";
const EMPTY_PLACEHOLDER = "—";

const rupiahNumberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

const dateIdFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: DEFAULT_TIMEZONE,
});

const dateTimeIdFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: DEFAULT_TIMEZONE,
});

function parseDateInput(
  date: Date | string | number | null | undefined,
): Date | null {
  if (date === null || date === undefined || date === "") {
    return null;
  }
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format nominal ke format Rupiah Indonesia, contoh: `Rp 1.500.000`.
 * Mengembalikan `—` jika nilai kosong atau tidak valid.
 */
export function formatRupiah(
  amount: number | string | null | undefined,
): string {
  if (amount === null || amount === undefined || amount === "") {
    return EMPTY_PLACEHOLDER;
  }

  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    return EMPTY_PLACEHOLDER;
  }

  const isNegative = numeric < 0;
  const formatted = rupiahNumberFormatter.format(Math.round(Math.abs(numeric)));
  return `${isNegative ? "-" : ""}Rp ${formatted}`;
}

/**
 * Format tanggal Indonesia dengan zona waktu Asia/Jakarta, contoh: `29 Des 2026`.
 */
export function formatDateId(
  date: Date | string | number | null | undefined,
): string {
  const parsed = parseDateInput(date);
  if (!parsed) {
    return EMPTY_PLACEHOLDER;
  }
  return dateIdFormatter.format(parsed);
}

/**
 * Format tanggal dan waktu Indonesia dengan zona waktu Asia/Jakarta (WIB),
 * contoh: `29 Des 2026, 14.30 WIB`.
 */
export function formatDateTimeId(
  date: Date | string | number | null | undefined,
): string {
  const parsed = parseDateInput(date);
  if (!parsed) {
    return EMPTY_PLACEHOLDER;
  }
  return `${dateTimeIdFormatter.format(parsed)} WIB`;
}

/**
 * Normalisasi nomor WhatsApp Indonesia ke format internasional tanpa `+`,
 * contoh: `0812-3456-7890` atau `+62 812 3456 7890` -> `6281234567890`.
 */
export function normalizeWhatsappNumber(
  phone: string | null | undefined,
): string {
  if (!phone) {
    return "";
  }

  const digits = phone.replace(/\D/g, "");
  if (!digits) {
    return "";
  }

  if (digits.startsWith("62")) {
    return digits;
  }

  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }

  if (digits.startsWith("8")) {
    return `62${digits}`;
  }

  return digits;
}
