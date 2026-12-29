"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guard";
import { generateTemporaryPassword, hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const createClientPortalAccountSchema = z.object({
  clientId: z.string().trim().min(1, "ID klien wajib diisi."),
  name: z.string().trim().min(2, "Nama akun minimal 2 karakter.").max(120),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .transform((v) => v.toLowerCase()),
});

export type CreateClientPortalAccountInput = z.infer<
  typeof createClientPortalAccountSchema
>;

export type CreateClientPortalAccountResult =
  | {
      success: true;
      account: {
        id: string;
        name: string;
        email: string;
        clientId: string;
      };
      /** Password sementara acak yang hanya ditampilkan satu kali di modal admin. */
      temporaryPassword: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Membuat akun portal klien (role CLIENT) oleh ADMIN tanpa registrasi publik.
 * Mengembalikan password sementara acak satu kali dan menandai `mustChangePassword = true`.
 */
export async function createClientPortalAccount(
  input: CreateClientPortalAccountInput,
): Promise<CreateClientPortalAccountResult> {
  const admin = await requireAdmin();

  const parsed = createClientPortalAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data akun klien tidak valid.",
    };
  }

  const { clientId, name, email } = parsed.data;

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, name: true },
  });

  if (!client) {
    return { success: false, error: "Data klien tidak ditemukan." };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    return {
      success: false,
      error: "Email tersebut sudah digunakan oleh akun lain.",
    };
  }

  const temporaryPassword = generateTemporaryPassword(12);
  const passwordHash = await hashPassword(temporaryPassword);

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: "CLIENT",
        clientId: client.id,
        isActive: true,
        mustChangePassword: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        clientId: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorLabel: admin.email,
        action: "CLIENT_PORTAL_ACCOUNT_CREATED",
        entityType: "User",
        entityId: user.id,
        afterJson: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: "CLIENT",
          clientId: user.clientId,
          mustChangePassword: true,
        },
      },
    });

    return user;
  });

  revalidatePath(`/admin/klien/${client.id}`);
  revalidatePath("/admin/klien");

  return {
    success: true,
    account: {
      id: createdUser.id,
      name: createdUser.name,
      email: createdUser.email,
      clientId: createdUser.clientId ?? client.id,
    },
    temporaryPassword,
  };
}
