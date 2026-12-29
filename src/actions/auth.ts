"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { requireSession } from "@/lib/auth-guard";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export interface ActionState {
  error?: string;
  success?: string;
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data login tidak valid.",
    };
  }

  const { email, password } = parsed.data;

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Email atau kata sandi tidak valid." };
    }
    throw error;
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      role: true,
      mustChangePassword: true,
    },
  });

  if (!user) {
    return { error: "Akun tidak ditemukan." };
  }

  if (user.mustChangePassword) {
    redirect("/ganti-password");
  }

  redirect(user.role === "ADMIN" ? "/admin" : "/portal");
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi."),
    newPassword: z
      .string()
      .min(8, "Kata sandi baru minimal 8 karakter.")
      .max(128, "Kata sandi baru maksimal 128 karakter."),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak cocok.",
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
  });

export async function changePasswordAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const currentUser = await requireSession({ allowMustChangePassword: true });

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Data ganti kata sandi tidak valid.",
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: currentUser.id },
    select: {
      id: true,
      email: true,
      role: true,
      passwordHash: true,
    },
  });

  if (!dbUser) {
    return { error: "Akun tidak ditemukan." };
  }

  const isCurrentValid = await verifyPassword(
    parsed.data.currentPassword,
    dbUser.passwordHash,
  );

  if (!isCurrentValid) {
    return { error: "Kata sandi saat ini tidak sesuai." };
  }

  const newHash = await hashPassword(parsed.data.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: dbUser.id,
        actorLabel: dbUser.email,
        action: "PASSWORD_CHANGED",
        entityType: "User",
        entityId: dbUser.id,
      },
    }),
  ]);

  // Terbitkan ulang JWT sesi agar mustChangePassword = false langsung aktif di proxy
  await signIn("credentials", {
    email: dbUser.email,
    password: parsed.data.newPassword,
    redirect: false,
  });

  redirect(dbUser.role === "ADMIN" ? "/admin" : "/portal");
}
