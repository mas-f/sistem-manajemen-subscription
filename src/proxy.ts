import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

export const proxy = auth((req) => {
  const { nextUrl } = req;
  const pathname = nextUrl.pathname;
  const user = req.auth?.user;

  const isLoggedIn = Boolean(user);
  const role = user?.role;
  const mustChangePassword = Boolean(user?.mustChangePassword);

  const isAdminApi = pathname.startsWith("/api/admin");
  const isPortalApi = pathname.startsWith("/api/portal");
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isPortalRoute =
    pathname === "/portal" || pathname.startsWith("/portal/");
  const isLoginRoute = pathname === "/login";
  const isChangePasswordRoute = pathname === "/ganti-password";

  // Proteksi API Admin
  if (isAdminApi) {
    if (!isLoggedIn) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 },
      );
    }
    if (mustChangePassword) {
      return NextResponse.json(
        { error: "Wajib mengganti kata sandi terlebih dahulu." },
        { status: 403 },
      );
    }
    if (role !== "ADMIN") {
      return NextResponse.json(
        { error: "Akses ditolak. Khusus administrator." },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

  // Proteksi API Portal Klien
  if (isPortalApi) {
    if (!isLoggedIn) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan." },
        { status: 401 },
      );
    }
    if (mustChangePassword) {
      return NextResponse.json(
        { error: "Wajib mengganti kata sandi terlebih dahulu." },
        { status: 403 },
      );
    }
    if (role !== "CLIENT") {
      return NextResponse.json(
        { error: "Akses ditolak. Khusus akun portal klien." },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }

  // Halaman ganti password hanya untuk pengguna yang sudah login
  if (isChangePasswordRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    return NextResponse.next();
  }

  // Pengguna yang sudah login mengakses /login -> arahkan ke tujuan sesuai role
  if (isLoginRoute && isLoggedIn) {
    if (mustChangePassword) {
      return NextResponse.redirect(new URL("/ganti-password", nextUrl));
    }
    const destination = role === "ADMIN" ? "/admin" : "/portal";
    return NextResponse.redirect(new URL(destination, nextUrl));
  }

  // Proteksi halaman Admin
  if (isAdminRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    if (mustChangePassword) {
      return NextResponse.redirect(new URL("/ganti-password", nextUrl));
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/portal", nextUrl));
    }
    return NextResponse.next();
  }

  // Proteksi halaman Portal Klien
  if (isPortalRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    if (mustChangePassword) {
      return NextResponse.redirect(new URL("/ganti-password", nextUrl));
    }
    if (role !== "CLIENT") {
      return NextResponse.redirect(new URL("/admin", nextUrl));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
