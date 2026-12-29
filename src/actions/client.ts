"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { normalizeWhatsappNumber } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const clientSchema = z.object({
  name: z.string().trim().min(2, "Nama usaha/instansi minimal 2 karakter.").max(150),
  picName: z.string().trim().min(2, "Nama PIC minimal 2 karakter.").max(120),
  whatsapp: z
    .string()
    .trim()
    .min(8, "Nomor WhatsApp tidak valid.")
    .max(30)
    .transform((v) => normalizeWhatsappNumber(v))
    .refine((v) => /^62\d{8,14}$/.test(v), {
      message: "Nomor WhatsApp harus berupa nomor Indonesia valid (misal 0812... atau 62812...).",
    }),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .transform((v) => v.toLowerCase()),
  address: z.string().trim().max(500).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export type ClientFormInput = z.input<typeof clientSchema>;

export type ClientActionResult =
  | { success: true; clientId: string }
  | { success: false; error: string };

export async function createClientAction(
  input: ClientFormInput,
): Promise<ClientActionResult> {
  const admin = await requireAdmin();

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data klien tidak valid.",
    };
  }

  const data = parsed.data;

  const created = await prisma.$transaction(async (tx) => {
    const client = await tx.client.create({
      data: {
        name: data.name,
        picName: data.picName,
        whatsapp: data.whatsapp,
        email: data.email,
        address: data.address || null,
        notes: data.notes || null,
        isActive: data.isActive,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "CLIENT_CREATED",
        entityType: "Client",
        entityId: client.id,
        afterJson: {
          name: client.name,
          picName: client.picName,
          whatsapp: client.whatsapp,
          email: client.email,
          isActive: client.isActive,
        },
      },
    });

    return client;
  });

  revalidatePath("/admin/klien");
  return { success: true, clientId: created.id };
}

export async function updateClientAction(
  clientId: string,
  input: ClientFormInput,
): Promise<ClientActionResult> {
  const admin = await requireAdmin();

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data klien tidak valid.",
    };
  }

  const existing = await prisma.client.findUnique({
    where: { id: clientId },
  });

  if (!existing) {
    return { success: false, error: "Data klien tidak ditemukan." };
  }

  const data = parsed.data;

  await prisma.$transaction(async (tx) => {
    const updated = await tx.client.update({
      where: { id: clientId },
      data: {
        name: data.name,
        picName: data.picName,
        whatsapp: data.whatsapp,
        email: data.email,
        address: data.address || null,
        notes: data.notes || null,
        isActive: data.isActive,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "CLIENT_UPDATED",
        entityType: "Client",
        entityId: updated.id,
        beforeJson: {
          name: existing.name,
          picName: existing.picName,
          whatsapp: existing.whatsapp,
          email: existing.email,
          isActive: existing.isActive,
        },
        afterJson: {
          name: updated.name,
          picName: updated.picName,
          whatsapp: updated.whatsapp,
          email: updated.email,
          isActive: updated.isActive,
        },
      },
    });
  });

  revalidatePath("/admin/klien");
  revalidatePath(`/admin/klien/${clientId}`);
  return { success: true, clientId };
}
