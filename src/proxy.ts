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
  const isInvoicePrintRoute = pathname.startsWith("/invoice/");
  const isLoginRoute = pathname === "/login";
  const isChangePasswordRoute = pathname === "/ganti-password";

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

  if (isChangePasswordRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    return NextResponse.next();
  }

  if (isLoginRoute && isLoggedIn) {
    if (mustChangePassword) {
      return NextResponse.redirect(new URL("/ganti-password", nextUrl));
    }
    const destination = role === "ADMIN" ? "/admin" : "/portal";
    return NextResponse.redirect(new URL(destination, nextUrl));
  }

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

  if (isInvoicePrintRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    if (mustChangePassword) {
      return NextResponse.redirect(new URL("/ganti-password", nextUrl));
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
