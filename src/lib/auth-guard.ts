import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  clientId: string | null;
  mustChangePassword: boolean;
}

export interface AuthenticatedClientUser extends AuthenticatedUser {
  role: "CLIENT";
  clientId: string;
}

export interface AuthenticatedAdminUser extends AuthenticatedUser {
  role: "ADMIN";
}

/**
 * Mengambil user terautentikasi dan memverifikasi status aktif + flag
 * `mustChangePassword` langsung ke database (tanpa mengekspos `passwordHash`).
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      clientId: true,
      isActive: true,
      mustChangePassword: true,
      client: {
        select: {
          isActive: true,
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  if (user.role === "CLIENT" && (!user.clientId || !user.client?.isActive)) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    clientId: user.clientId,
    mustChangePassword: user.mustChangePassword,
  };
}

/**
 * Guard untuk Server Component / Server Action yang mewajibkan sesi aktif.
 */
export async function requireSession(options?: {
  allowMustChangePassword?: boolean;
}): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  if (user.mustChangePassword && !options?.allowMustChangePassword) {
    redirect("/ganti-password");
  }

  return user;
}

/**
 * Guard untuk halaman & Server Action khusus ADMIN.
 */
export async function requireAdmin(): Promise<AuthenticatedAdminUser> {
  const user = await requireSession();
  if (user.role !== "ADMIN") {
    redirect("/portal");
  }
  return user as AuthenticatedAdminUser;
}

/**
 * Guard untuk halaman & Server Action khusus CLIENT.
 * Menjamin `clientId` non-null untuk mencegah celah IDOR.
 */
export async function requireClient(): Promise<AuthenticatedClientUser> {
  const user = await requireSession();
  if (user.role !== "CLIENT" || !user.clientId) {
    if (user.role === "ADMIN") {
      redirect("/admin");
    }
    redirect("/login");
  }
  return user as AuthenticatedClientUser;
}

type ApiGuardResult<T> =
  | { user: T; errorResponse: null }
  | { user: null; errorResponse: NextResponse };

/**
 * Guard untuk API Route yang memerlukan sesi aktif.
 */
export async function requireSessionApi(options?: {
  allowMustChangePassword?: boolean;
}): Promise<ApiGuardResult<AuthenticatedUser>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 },
      ),
    };
  }

  if (user.mustChangePassword && !options?.allowMustChangePassword) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Anda wajib mengganti kata sandi terlebih dahulu." },
        { status: 403 },
      ),
    };
  }

  return { user, errorResponse: null };
}

/**
 * Guard untuk API Route khusus `/api/admin/**`.
 */
export async function requireAdminApi(): Promise<
  ApiGuardResult<AuthenticatedAdminUser>
> {
  const result = await requireSessionApi();
  if (result.errorResponse) {
    return result;
  }
  if (result.user.role !== "ADMIN") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Khusus administrator." },
        { status: 403 },
      ),
    };
  }
  return { user: result.user as AuthenticatedAdminUser, errorResponse: null };
}

/**
 * Guard untuk API Route khusus `/api/portal/**`.
 */
export async function requireClientApi(): Promise<
  ApiGuardResult<AuthenticatedClientUser>
> {
  const result = await requireSessionApi();
  if (result.errorResponse) {
    return result;
  }
  if (result.user.role !== "CLIENT" || !result.user.clientId) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Khusus akun portal klien." },
        { status: 403 },
      ),
    };
  }
  return { user: result.user as AuthenticatedClientUser, errorResponse: null };
}
