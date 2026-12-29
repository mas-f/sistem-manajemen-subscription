import type { BillingCycle, InfraAssetType, ServiceStatus, SubscriptionCategory } from "@/generated/prisma/enums";

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  MONTHLY: "Bulanan",
  QUARTERLY: "Triwulanan (3 Bln)",
  SEMIANNUAL: "Semesteran (6 Bln)",
  ANNUAL: "Tahunan",
};

export const BILLING_CYCLE_MONTHS: Record<BillingCycle, number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  SEMIANNUAL: 6,
  ANNUAL: 12,
};

export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  ACTIVE: "Aktif",
  GRACE_PERIOD: "Masa Tenggang",
  SUSPENDED: "Ditangguhkan",
};

export const INFRA_ASSET_TYPE_LABELS: Record<InfraAssetType, string> = {
  VPS: "VPS",
  DOMAIN: "Domain",
  STORAGE: "Storage",
  OTHER: "Lainnya",
};

export const SUBSCRIPTION_CATEGORY_LABELS: Record<SubscriptionCategory, string> = {
  VPS_RECURRING: "VPS Berulang",
  DOMAIN_RECURRING: "Domain Tahunan",
  BUNDLE_ALL_IN: "Paket All-In",
  OTHER_RECURRING: "Lainnya",
};

/**
 * Normalisasi nominal siklus langganan ke nilai setara per bulan (MRR).
 */
export function normalizeToMonthly(amount: number, cycle: BillingCycle): number {
  const months = BILLING_CYCLE_MONTHS[cycle] || 1;
  return Math.round(amount / months);
}

/**
 * Hitung selisih hari dari hari ini ke tanggal target (positif = masih tersisa, negatif = lewat).
 */
export function daysUntilDate(targetDate: Date | string, now: Date = new Date()): number {
  const target = targetDate instanceof Date ? targetDate : new Date(targetDate);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  );
  const diffMs = startOfTarget.getTime() - startOfToday.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}
