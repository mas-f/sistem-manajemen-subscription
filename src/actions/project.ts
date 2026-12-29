"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const projectSchema = z.object({
  clientId: z.string().trim().min(1, "Klien wajib dipilih."),
  name: z.string().trim().min(2, "Nama proyek minimal 2 karakter.").max(150),
  appUrl: z
    .string()
    .trim()
    .url("URL aplikasi harus diawali http:// atau https://.")
    .or(z.literal(""))
    .optional()
    .default(""),
  description: z.string().trim().max(1000).optional().default(""),
  gracePeriodDays: z.coerce
    .number()
    .int("Masa tenggang harus bilangan bulat.")
    .min(0)
    .max(60)
    .default(5),
  initialBuildPrice: z
    .union([z.coerce.number().min(0), z.literal(""), z.null(), z.undefined()])
    .transform((v) => (v === "" || v === null || v === undefined ? null : Math.round(Number(v)))),
  handoverDate: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? new Date(v) : null)),
});

export type ProjectFormInput = z.input<typeof projectSchema>;

export type ProjectActionResult =
  | { success: true; projectId: string }
  | { success: false; error: string };

export async function createProjectAction(
  input: ProjectFormInput,
): Promise<ProjectActionResult> {
  const admin = await requireAdmin();

  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid.",
    };
  }

  const data = parsed.data;
  const client = await prisma.client.findUnique({
    where: { id: data.clientId },
    select: { id: true },
  });

  if (!client) {
    return { success: false, error: "Klien tidak ditemukan." };
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        clientId: data.clientId,
        name: data.name,
        appUrl: data.appUrl || null,
        description: data.description || null,
        gracePeriodDays: data.gracePeriodDays,
        initialBuildPrice: data.initialBuildPrice,
        handoverDate: data.handoverDate,
        serviceStatus: "ACTIVE",
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: created.id,
        afterJson: {
          clientId: created.clientId,
          name: created.name,
          serviceStatus: created.serviceStatus,
          gracePeriodDays: created.gracePeriodDays,
        },
      },
    });

    return created;
  });

  revalidatePath(`/admin/klien/${data.clientId}`);
  revalidatePath("/admin/klien");
  return { success: true, projectId: project.id };
}

const serviceStatusSchema = z.object({
  projectId: z.string().trim().min(1, "ID proyek wajib diisi."),
  serviceStatus: z.enum(["ACTIVE", "GRACE_PERIOD", "SUSPENDED"]),
  statusReason: z
    .string()
    .trim()
    .min(5, "Alasan perubahan status wajib diisi minimal 5 karakter.")
    .max(500),
});

export type UpdateServiceStatusInput = z.infer<typeof serviceStatusSchema>;

export async function updateProjectServiceStatusAction(
  input: UpdateServiceStatusInput,
): Promise<ProjectActionResult> {
  const admin = await requireAdmin();

  const parsed = serviceStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data perubahan status tidak valid.",
    };
  }

  const { projectId, serviceStatus, statusReason } = parsed.data;

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      clientId: true,
      name: true,
      serviceStatus: true,
      statusReason: true,
      statusUpdatedAt: true,
    },
  });

  if (!existing) {
    return { success: false, error: "Proyek tidak ditemukan." };
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: existing.id },
      data: {
        serviceStatus,
        statusReason,
        statusUpdatedAt: now,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "PROJECT_SERVICE_STATUS_CHANGED",
        entityType: "Project",
        entityId: existing.id,
        beforeJson: {
          projectName: existing.name,
          serviceStatus: existing.serviceStatus,
          statusReason: existing.statusReason,
        },
        afterJson: {
          projectName: existing.name,
          serviceStatus,
          statusReason,
          statusUpdatedAt: now.toISOString(),
        },
        reason: statusReason,
      },
    });
  });

  revalidatePath(`/admin/klien/${existing.clientId}`);
  revalidatePath("/admin/klien");
  revalidatePath("/admin/audit");
  revalidatePath("/portal");

  return { success: true, projectId: existing.id };
}

const subscriptionItemSchema = z.object({
  projectId: z.string().trim().min(1, "Proyek wajib dipilih."),
  infraAssetId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v !== "NONE" ? v : null)),
  category: z.enum([
    "VPS_RECURRING",
    "DOMAIN_RECURRING",
    "BUNDLE_ALL_IN",
    "OTHER_RECURRING",
  ]),
  label: z.string().trim().min(2, "Label langganan minimal 2 karakter.").max(150),
  priceAmount: z.coerce.number().min(0, "Harga jual tidak boleh negatif."),
  costAmount: z.coerce.number().min(0, "Harga modal tidak boleh negatif."),
  billingCycle: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL"]),
  nextBillingDate: z
    .string()
    .trim()
    .min(1, "Tanggal tagih berikutnya wajib diisi.")
    .transform((v) => new Date(v)),
  isActive: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional().default(""),
});

export type SubscriptionItemFormInput = z.input<typeof subscriptionItemSchema>;

export type SubscriptionItemActionResult =
  | { success: true; itemId: string }
  | { success: false; error: string };

export async function createSubscriptionItemAction(
  input: SubscriptionItemFormInput,
): Promise<SubscriptionItemActionResult> {
  const admin = await requireAdmin();

  const parsed = subscriptionItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data item langganan tidak valid.",
    };
  }

  const data = parsed.data;
  const project = await prisma.project.findUnique({
    where: { id: data.projectId },
    select: { id: true, clientId: true },
  });

  if (!project) {
    return { success: false, error: "Proyek tidak ditemukan." };
  }

  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.subscriptionItem.create({
      data: {
        projectId: data.projectId,
        infraAssetId: data.infraAssetId,
        category: data.category,
        label: data.label,
        priceAmount: Math.round(data.priceAmount),
        costAmount: Math.round(data.costAmount),
        billingCycle: data.billingCycle,
        nextBillingDate: data.nextBillingDate,
        isActive: data.isActive,
        notes: data.notes || null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "SUBSCRIPTION_ITEM_CREATED",
        entityType: "SubscriptionItem",
        entityId: item.id,
        afterJson: {
          projectId: item.projectId,
          category: item.category,
          label: item.label,
          priceAmount: decimalToNumber(item.priceAmount),
          costAmount: decimalToNumber(item.costAmount),
          billingCycle: item.billingCycle,
        },
      },
    });

    return item;
  });

  revalidatePath(`/admin/klien/${project.clientId}`);
  revalidatePath("/admin/klien");
  return { success: true, itemId: created.id };
}

export async function toggleSubscriptionItemActiveAction(
  itemId: string,
  nextActive: boolean,
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin();

  const existing = await prisma.subscriptionItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      label: true,
      isActive: true,
      project: { select: { clientId: true } },
    },
  });

  if (!existing) {
    return { success: false, error: "Item langganan tidak ditemukan." };
  }

  await prisma.$transaction([
    prisma.subscriptionItem.update({
      where: { id: existing.id },
      data: { isActive: nextActive },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "SUBSCRIPTION_ITEM_UPDATED",
        entityType: "SubscriptionItem",
        entityId: existing.id,
        beforeJson: { label: existing.label, isActive: existing.isActive },
        afterJson: { label: existing.label, isActive: nextActive },
      },
    }),
  ]);

  revalidatePath(`/admin/klien/${existing.project.clientId}`);
  revalidatePath("/admin/klien");
  return { success: true };
}
