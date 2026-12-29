import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "@/generated/prisma/enums";

/**
 * Konfigurasi dasar Auth.js v5 yang ringan (tanpa Prisma/bcrypt)
 * agar aman digunakan di `src/proxy.ts`.
 */
export const authConfig = {
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 hari
  },
  providers: [],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.clientId = user.clientId;
        token.mustChangePassword = user.mustChangePassword;
      }

      if (trigger === "update" && session) {
        const updated = session as { mustChangePassword?: boolean };
        if (typeof updated.mustChangePassword === "boolean") {
          token.mustChangePassword = updated.mustChangePassword;
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.id === "string" ? token.id : "";
        session.user.role = (token.role as UserRole) ?? "CLIENT";
        session.user.clientId =
          typeof token.clientId === "string" ? token.clientId : null;
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
