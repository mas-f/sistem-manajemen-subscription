import { z } from "zod";

const emptyToUndefined = (value: unknown) => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
};

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());
const optionalUrl = () => z.preprocess(emptyToUndefined, z.url().optional());
const optionalPort = () =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).optional(),
  );

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    // Database (PostgreSQL — Neon / Supabase / lokal)
    DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
    DIRECT_URL: optionalString(),

    // Aplikasi & Keamanan
    APP_URL: z.preprocess(
      emptyToUndefined,
      z.url().default("http://localhost:3000"),
    ),
    AUTH_SECRET: z.string().min(16, "AUTH_SECRET minimal 16 karakter"),
    CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(8).optional()),

    // Email Provider (opsional di development agar aplikasi tetap bisa boot)
    MAIL_PROVIDER: z
      .preprocess(
        emptyToUndefined,
        z.enum(["console", "resend", "smtp"]).optional(),
      )
      .default("console"),
    MAIL_FROM: optionalString(),
    RESEND_API_KEY: optionalString(),
    SMTP_HOST: optionalString(),
    SMTP_PORT: optionalPort(),
    SMTP_USER: optionalString(),
    SMTP_PASS: optionalString(),

    // Storage Provider (bukti transfer, kuitansi PDF, dll. — opsional di development)
    STORAGE_PROVIDER: z
      .preprocess(
        emptyToUndefined,
        z.enum(["local", "s3", "r2", "supabase"]).optional(),
      )
      .default("local"),
    STORAGE_BUCKET: optionalString(),
    STORAGE_REGION: optionalString(),
    STORAGE_ENDPOINT: optionalUrl(),
    STORAGE_ACCESS_KEY_ID: optionalString(),
    STORAGE_SECRET_ACCESS_KEY: optionalString(),
    STORAGE_PUBLIC_URL: optionalUrl(),
  })
  .superRefine((data, ctx) => {
    const isProduction = data.NODE_ENV === "production";

    if (isProduction && !data.CRON_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["CRON_SECRET"],
        message: "CRON_SECRET wajib diisi pada environment production",
      });
    }

    if (data.MAIL_PROVIDER === "resend") {
      if (!data.RESEND_API_KEY && isProduction) {
        ctx.addIssue({
          code: "custom",
          path: ["RESEND_API_KEY"],
          message:
            "RESEND_API_KEY wajib diisi saat MAIL_PROVIDER=resend di production",
        });
      }
      if (!data.MAIL_FROM && isProduction) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM"],
          message: "MAIL_FROM wajib diisi saat mengirim email di production",
        });
      }
    }

    if (data.MAIL_PROVIDER === "smtp" && isProduction) {
      if (!data.SMTP_HOST) {
        ctx.addIssue({
          code: "custom",
          path: ["SMTP_HOST"],
          message: "SMTP_HOST wajib diisi saat MAIL_PROVIDER=smtp",
        });
      }
      if (!data.SMTP_PORT) {
        ctx.addIssue({
          code: "custom",
          path: ["SMTP_PORT"],
          message: "SMTP_PORT wajib diisi saat MAIL_PROVIDER=smtp",
        });
      }
      if (!data.MAIL_FROM) {
        ctx.addIssue({
          code: "custom",
          path: ["MAIL_FROM"],
          message: "MAIL_FROM wajib diisi saat MAIL_PROVIDER=smtp",
        });
      }
    }

    if (data.STORAGE_PROVIDER !== "local" && isProduction) {
      if (!data.STORAGE_BUCKET) {
        ctx.addIssue({
          code: "custom",
          path: ["STORAGE_BUCKET"],
          message: "STORAGE_BUCKET wajib diisi untuk cloud storage di production",
        });
      }
      if (!data.STORAGE_ACCESS_KEY_ID || !data.STORAGE_SECRET_ACCESS_KEY) {
        ctx.addIssue({
          code: "custom",
          path: ["STORAGE_ACCESS_KEY_ID"],
          message:
            "STORAGE_ACCESS_KEY_ID dan STORAGE_SECRET_ACCESS_KEY wajib diisi untuk cloud storage di production",
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

/**
 * Memvalidasi dan mengembalikan variabel environment yang sudah bertipe aman.
 * Memanfaatkan cache agar tidak mem-parse berulang kali per request.
 */
export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Konfigurasi environment tidak valid: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
