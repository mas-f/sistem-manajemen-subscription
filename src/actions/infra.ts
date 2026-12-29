"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const projectLinkSchema = z.object({
  projectId: z.string().trim().min(1),
  costAllocationPct: z.coerce.number().int().min(1).max(100).default(100),
});

const infraAssetSchema = z.object({
  type: z.enum(["VPS", "DOMAIN", "STORAGE", "OTHER"]),
  provider: z.string().trim().min(2, "Provider minimal 2 karakter.").max(100),
  label: z.string().trim().min(2, "Label aset minimal 2 karakter.").max(150),
  hostnameOrDomain: z
    .string()
    .trim()
    .min(2, "Hostname/domain wajib diisi.")
    .max(200),
  costAmount: z.coerce.number().min(0, "Modal pokok tidak boleh negatif."),
  billingCycle: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL"]),
  renewalDate: z
    .string()
    .trim()
    .min(1, "Tanggal perpanjangan wajib diisi.")
    .transform((v) => new Date(v)),
  credentialRef: z.string().trim().max(255).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  projectLinks: z.array(projectLinkSchema).optional().default([]),
});

export type InfraAssetFormInput = z.input<typeof infraAssetSchema>;

export type InfraActionResult =
  | { success: true; assetId: string }
  | { success: false; error: string };

export async function createInfraAssetAction(
  input: InfraAssetFormInput,
): Promise<InfraActionResult> {
  const admin = await requireAdmin();

  const parsed = infraAssetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data aset infrastruktur tidak valid.",
    };
  }

  const data = parsed.data;

  // Deduplikasi projectLinks berdasarkan projectId
  const uniqueLinks = Array.from(
    new Map(data.projectLinks.map((l) => [l.projectId, l])).values(),
  );

  const created = await prisma.$transaction(async (tx) => {
    const asset = await tx.infraAsset.create({
      data: {
        type: data.type,
        provider: data.provider,
        label: data.label,
        hostnameOrDomain: data.hostnameOrDomain,
        costAmount: Math.round(data.costAmount),
        billingCycle: data.billingCycle,
        renewalDate: data.renewalDate,
        credentialRef: data.credentialRef || null,
        notes: data.notes || null,
        projectLinks:
          uniqueLinks.length > 0
            ? {
                create: uniqueLinks.map((link) => ({
                  projectId: link.projectId,
                  costAllocationPct: link.costAllocationPct,
                })),
              }
            : undefined,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INFRA_ASSET_CREATED",
        entityType: "InfraAsset",
        entityId: asset.id,
        afterJson: {
          type: asset.type,
          provider: asset.provider,
          label: asset.label,
          hostnameOrDomain: asset.hostnameOrDomain,
          costAmount: decimalToNumber(asset.costAmount),
          billingCycle: asset.billingCycle,
          linkedProjectsCount: uniqueLinks.length,
        },
      },
    });

    return asset;
  });

  revalidatePath("/admin/infrastruktur");
  revalidatePath("/admin/klien");
  return { success: true, assetId: created.id };
}

export async function updateInfraAssetAction(
  assetId: string,
  input: InfraAssetFormInput,
): Promise<InfraActionResult> {
  const admin = await requireAdmin();

  const parsed = infraAssetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data aset infrastruktur tidak valid.",
    };
  }

  const existing = await prisma.infraAsset.findUnique({
    where: { id: assetId },
    include: { projectLinks: true },
  });

  if (!existing) {
    return { success: false, error: "Aset infrastruktur tidak ditemukan." };
  }

  const data = parsed.data;
  const uniqueLinks = Array.from(
    new Map(data.projectLinks.map((l) => [l.projectId, l])).values(),
  );

  await prisma.$transaction(async (tx) => {
    const updated = await tx.infraAsset.update({
      where: { id: assetId },
      data: {
        type: data.type,
        provider: data.provider,
        label: data.label,
        hostnameOrDomain: data.hostnameOrDomain,
        costAmount: Math.round(data.costAmount),
        billingCycle: data.billingCycle,
        renewalDate: data.renewalDate,
        credentialRef: data.credentialRef || null,
        notes: data.notes || null,
      },
    });

    await tx.projectInfraLink.deleteMany({
      where: { infraAssetId: assetId },
    });

    if (uniqueLinks.length > 0) {
      await tx.projectInfraLink.createMany({
        data: uniqueLinks.map((link) => ({
          infraAssetId: assetId,
          projectId: link.projectId,
          costAllocationPct: link.costAllocationPct,
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INFRA_ASSET_UPDATED",
        entityType: "InfraAsset",
        entityId: updated.id,
        beforeJson: {
          type: existing.type,
          provider: existing.provider,
          label: existing.label,
          costAmount: decimalToNumber(existing.costAmount),
          renewalDate: existing.renewalDate.toISOString(),
        },
        afterJson: {
          type: updated.type,
          provider: updated.provider,
          label: updated.label,
          costAmount: decimalToNumber(updated.costAmount),
          renewalDate: updated.renewalDate.toISOString(),
          linkedProjectsCount: uniqueLinks.length,
        },
      },
    });
  });

  revalidatePath("/admin/infrastruktur");
  revalidatePath("/admin/klien");
  return { success: true, assetId };
}

export async function deleteInfraAssetAction(
  assetId: string,
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin();

  const existing = await prisma.infraAsset.findUnique({
    where: { id: assetId },
  });

  if (!existing) {
    return { success: false, error: "Aset infrastruktur tidak ditemukan." };
  }

  await prisma.$transaction([
    prisma.infraAsset.delete({ where: { id: assetId } }),
    prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "INFRA_ASSET_DELETED",
        entityType: "InfraAsset",
        entityId: existing.id,
        beforeJson: {
          type: existing.type,
          provider: existing.provider,
          label: existing.label,
          hostnameOrDomain: existing.hostnameOrDomain,
        },
      },
    }),
  ]);

  revalidatePath("/admin/infrastruktur");
  return { success: true };
}
