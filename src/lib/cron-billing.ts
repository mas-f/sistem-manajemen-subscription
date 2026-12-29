import type { InvoiceLineItemType, SubscriptionCategory } from "@/generated/prisma/enums";
import {
  calculateInvoiceTotals,
  computeBillingPeriod,
  getJakartaDateParts,
} from "@/lib/invoice-calc";
import { generateNextInvoiceNumber } from "@/lib/invoice-number";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export interface BillingCronResult {
  executedAt: string;
  windowDays: number;
  createdInvoices: Array<{
    id: string;
    invoiceNo: string;
    clientId: string;
    clientName: string;
    totalAmount: number;
    itemCount: number;
  }>;
  skippedDuplicates: number;
  overdueCount: number;
}

function mapCategoryToLineItemType(
  category: SubscriptionCategory,
): InvoiceLineItemType {
  switch (category) {
    case "VPS_RECURRING":
      return "VPS_RECURRING";
    case "DOMAIN_RECURRING":
      return "DOMAIN_RECURRING";
    case "BUNDLE_ALL_IN":
      return "BUNDLE_ALL_IN";
    case "OTHER_RECURRING":
    default:
      return "CUSTOM";
  }
}

/**
 * Menjalankan pengecekan & penerbitan invoice otomatis secara idempoten.
 * - Mengambil SubscriptionItem aktif dengan `nextBillingDate <= today + autoInvoiceDaysBefore`.
 * - Mengelompokkan item berdasarkan (clientId + tanggal jatuh tempo WIB).
 * - Memanfaatkan unique constraint `(subscriptionItemId, billingPeriodKey)` untuk mencegah duplikasi.
 */
export async function runDailyBillingJob(params?: {
  actorUserId?: string | null;
  actorLabel?: string;
}): Promise<BillingCronResult> {
  const now = new Date();
  const actorUserId = params?.actorUserId ?? null;
  const actorLabel = params?.actorLabel ?? "SYSTEM_CRON";

  const settings = await prisma.appSettings.findUnique({
    where: { id: "default" },
  });

  const windowDays = settings?.autoInvoiceDaysBefore ?? 14;
  const taxEnabled = settings?.defaultTaxEnabled ?? false;
  const taxRatePercent = decimalToNumber(settings?.defaultTaxRatePercent, 0);
  const invoicePrefix = settings?.invoicePrefix ?? "INV";

  const cutoffDate = new Date(now);
  cutoffDate.setDate(cutoffDate.getDate() + windowDays);

  const dueItems = await prisma.subscriptionItem.findMany({
    where: {
      isActive: true,
      nextBillingDate: { lte: cutoffDate },
      project: {
        client: {
          isActive: true,
        },
      },
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          clientId: true,
          client: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: [{ nextBillingDate: "asc" }, { createdAt: "asc" }],
  });

  // Cek item mana yang sudah punya InvoiceLineItem untuk periode saat ini (idempoten)
  const candidateItems = dueItems.map((item) => {
    const period = computeBillingPeriod(item.nextBillingDate, item.billingCycle);
    const dueDateKey = getJakartaDateParts(item.nextBillingDate).dateKey;
    return {
      item,
      period,
      dueDateKey,
    };
  });

  let skippedDuplicates = 0;
  const existingKeys = new Set<string>();

  if (candidateItems.length > 0) {
    const existingLines = await prisma.invoiceLineItem.findMany({
      where: {
        OR: candidateItems.map((c) => ({
          subscriptionItemId: c.item.id,
          billingPeriodKey: c.period.billingPeriodKey,
        })),
      },
      select: {
        subscriptionItemId: true,
        billingPeriodKey: true,
      },
    });

    for (const line of existingLines) {
      if (line.subscriptionItemId && line.billingPeriodKey) {
        existingKeys.add(`${line.subscriptionItemId}::${line.billingPeriodKey}`);
      }
    }
  }

  // Kelompokkan berdasarkan clientId + dueDateKey (tanggal jatuh tempo sama)
  const grouped = new Map<
    string,
    {
      clientId: string;
      clientName: string;
      dueDate: Date;
      items: typeof candidateItems;
    }
  >();

  for (const candidate of candidateItems) {
    const key = `${candidate.item.id}::${candidate.period.billingPeriodKey}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      continue;
    }

    const groupKey = `${candidate.item.project.clientId}::${candidate.dueDateKey}`;
    const existingGroup = grouped.get(groupKey);
    if (existingGroup) {
      existingGroup.items.push(candidate);
    } else {
      grouped.set(groupKey, {
        clientId: candidate.item.project.clientId,
        clientName: candidate.item.project.client.name,
        dueDate: candidate.item.nextBillingDate,
        items: [candidate],
      });
    }
  }

  const createdInvoices: BillingCronResult["createdInvoices"] = [];

  for (const group of grouped.values()) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const invoiceNo = await generateNextInvoiceNumber(tx, {
          prefix: invoicePrefix,
          issueDate: now,
        });

        const uniqueProjectIds = Array.from(
          new Set(group.items.map((entry) => entry.item.projectId)),
        );
        const projectId =
          uniqueProjectIds.length === 1 ? uniqueProjectIds[0] : null;

        const linePayloads = group.items.map((entry) => {
          const unitPrice = decimalToNumber(entry.item.priceAmount);
          const costSnapshotAmount = decimalToNumber(entry.item.costAmount);
          return {
            subscriptionItemId: entry.item.id,
            itemType: mapCategoryToLineItemType(entry.item.category),
            description: `${entry.item.label} (${entry.item.project.name})`,
            quantity: 1,
            unitPrice,
            lineTotal: unitPrice,
            costSnapshotAmount,
            billingCycle: entry.item.billingCycle,
            periodStart: entry.period.periodStart,
            periodEnd: entry.period.periodEnd,
            billingPeriodKey: entry.period.billingPeriodKey,
          };
        });

        const totals = calculateInvoiceTotals({
          lines: linePayloads.map((l) => ({
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            costSnapshotAmount: l.costSnapshotAmount,
          })),
          taxEnabled,
          taxRatePercent,
        });

        const invoice = await tx.invoice.create({
          data: {
            invoiceNo,
            clientId: group.clientId,
            projectId,
            status: "UNPAID",
            issueDate: now,
            dueDate: group.dueDate,
            subtotalAmount: totals.subtotalAmount,
            taxEnabled: totals.taxEnabled,
            taxRatePercent: totals.taxRatePercent,
            taxAmount: totals.taxAmount,
            totalAmount: totals.totalAmount,
            totalCostAmount: totals.totalCostAmount,
            lineItems: {
              create: linePayloads,
            },
          },
          select: {
            id: true,
            invoiceNo: true,
            totalAmount: true,
          },
        });

        // Majukan `nextBillingDate` setiap SubscriptionItem ke siklus berikutnya
        for (const entry of group.items) {
          await tx.subscriptionItem.update({
            where: { id: entry.item.id },
            data: {
              nextBillingDate: entry.period.nextBillingDate,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorUserId,
            actorLabel,
            action: "INVOICE_AUTO_GENERATED",
            entityType: "Invoice",
            entityId: invoice.id,
            afterJson: {
              invoiceNo: invoice.invoiceNo,
              clientId: group.clientId,
              clientName: group.clientName,
              totalAmount: decimalToNumber(invoice.totalAmount),
              itemCount: linePayloads.length,
            },
          },
        });

        return {
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          clientId: group.clientId,
          clientName: group.clientName,
          totalAmount: decimalToNumber(invoice.totalAmount),
          itemCount: linePayloads.length,
        };
      });

      createdInvoices.push(result);
    } catch (error) {
      // Tangkap race condition unique constraint `(subscriptionItemId, billingPeriodKey)`
      const prismaCode =
        typeof error === "object" && error !== null && "code" in error
          ? (error as { code?: string }).code
          : undefined;
      if (prismaCode === "P2002") {
        skippedDuplicates += group.items.length;
        continue;
      }
      throw error;
    }
  }

  const overdueCount = await prisma.invoice.count({
    where: {
      status: "UNPAID",
      dueDate: { lt: now },
    },
  });

  return {
    executedAt: now.toISOString(),
    windowDays,
    createdInvoices,
    skippedDuplicates,
    overdueCount,
  };
}
