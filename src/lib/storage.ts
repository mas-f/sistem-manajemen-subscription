import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_PROOF_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES = {
  "image/jpeg": { extensions: [".jpg", ".jpeg"], defaultExt: ".jpg" },
  "image/png": { extensions: [".png"], defaultExt: ".png" },
  "application/pdf": { extensions: [".pdf"], defaultExt: ".pdf" },
} as const;

export type AllowedProofMimeType = keyof typeof ALLOWED_TYPES;

export interface ValidatedProofFile {
  buffer: Buffer;
  mimeType: AllowedProofMimeType;
  extension: string;
  originalName: string;
  sizeBytes: number;
}

/**
 * Validasi magic bytes (header biner file) agar ekstensi/MIME palsu selalu ditolak.
 */
function detectMimeFromMagicBytes(buffer: Buffer): AllowedProofMimeType | null {
  if (buffer.length < 5) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }

  return null;
}

export async function validateUploadedProofFile(
  file: File,
): Promise<
  | { ok: true; data: ValidatedProofFile }
  | { ok: false; error: string }
> {
  if (!file || file.size === 0) {
    return { ok: false, error: "File bukti transfer wajib diunggah." };
  }

  if (file.size > MAX_PROOF_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: "Ukuran file melebihi batas maksimum 5 MB.",
    };
  }

  const ext = path.extname(file.name).toLowerCase();
  const declaredMime = file.type.toLowerCase();

  if (!(declaredMime in ALLOWED_TYPES)) {
    return {
      ok: false,
      error: "Format file tidak didukung. Gunakan JPG, PNG, atau PDF.",
    };
  }

  const typedMime = declaredMime as AllowedProofMimeType;
  const allowedExts: readonly string[] = ALLOWED_TYPES[typedMime].extensions;
  if (!allowedExts.includes(ext)) {
    return {
      ok: false,
      error: "Ekstensi file tidak sesuai dengan tipe dokumen (JPG, PNG, PDF).",
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || detectedMime !== typedMime) {
    return {
      ok: false,
      error:
        "Isi file tidak valid atau tidak sesuai dengan format JPG, PNG, maupun PDF.",
    };
  }

  return {
    ok: true,
    data: {
      buffer,
      mimeType: detectedMime,
      extension: ALLOWED_TYPES[detectedMime].defaultExt,
      originalName: file.name.slice(0, 200),
      sizeBytes: buffer.length,
    },
  };
}

function getStorageProvider(): "local" | "supabase" | "s3" | "r2" {
  const raw = (process.env.STORAGE_PROVIDER || "local").toLowerCase();
  if (raw === "supabase" || raw === "s3" || raw === "r2") {
    return raw;
  }
  return "local";
}

function getLocalUploadDir(): string {
  return path.join(process.cwd(), ".uploads");
}

function sanitizeKey(key: string): string {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.includes("..")) {
    throw new Error("Kunci file storage tidak valid.");
  }
  return normalized;
}

/**
 * Helper penandatanganan AWS Signature V4 minimal untuk S3 / Cloudflare R2
 * tanpa ketergantungan SDK eksternal berat.
 */
function buildS3SignedHeaders(params: {
  method: "GET" | "PUT";
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  contentType?: string;
  payloadHash: string;
}): Record<string, string> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const service = "s3";

  const headers: Record<string, string> = {
    host: params.url.host,
    "x-amz-content-sha256": params.payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.contentType) {
    headers["content-type"] = params.contentType;
  }

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys
    .map((k) => `${k}:${headers[k].trim()}\n`)
    .join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [
    params.method,
    params.url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    params.payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${params.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");

  const hmac = (key: Buffer | string, data: string) =>
    createHmac("sha256", key).update(data).digest();

  const kDate = hmac(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, params.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  return {
    ...headers,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

function getCloudStorageConfig() {
  const bucket = process.env.STORAGE_BUCKET?.trim();
  const endpoint = process.env.STORAGE_ENDPOINT?.trim().replace(/\/+$/, "");
  const region = process.env.STORAGE_REGION?.trim() || "auto";
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY?.trim();

  if (!bucket || !endpoint) {
    throw new Error(
      "Konfigurasi STORAGE_BUCKET dan STORAGE_ENDPOINT wajib diisi untuk cloud storage.",
    );
  }

  return { bucket, endpoint, region, accessKeyId, secretAccessKey };
}

/**
 * Menyimpan file bukti transfer dengan nama UUID acak di private storage.
 */
export async function savePrivateProofFile(
  validated: ValidatedProofFile,
): Promise<{ fileKey: string }> {
  const fileKey = sanitizeKey(`proofs/${randomUUID()}${validated.extension}`);
  const provider = getStorageProvider();

  if (provider === "local") {
    const fullPath = path.join(getLocalUploadDir(), fileKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, validated.buffer);
    return { fileKey };
  }

  const config = getCloudStorageConfig();

  if (provider === "supabase") {
    const serviceKey = config.secretAccessKey;
    if (!serviceKey) {
      throw new Error(
        "STORAGE_SECRET_ACCESS_KEY (Supabase service_role key) wajib diisi.",
      );
    }
    const uploadUrl = `${config.endpoint}/storage/v1/object/${config.bucket}/${fileKey}`;
    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": validated.mimeType,
        "x-upsert": "false",
      },
      body: new Uint8Array(validated.buffer),
    });

    if (!res.ok) {
      throw new Error(`Gagal mengunggah file ke Supabase Storage (${res.status}).`);
    }
    return { fileKey };
  }

  // S3 / Cloudflare R2
  if (!config.accessKeyId || !config.secretAccessKey) {
    throw new Error(
      "STORAGE_ACCESS_KEY_ID dan STORAGE_SECRET_ACCESS_KEY wajib diisi.",
    );
  }

  const objectUrl = new URL(`${config.endpoint}/${config.bucket}/${fileKey}`);
  const payloadHash = createHash("sha256").update(validated.buffer).digest("hex");
  const signedHeaders = buildS3SignedHeaders({
    method: "PUT",
    url: objectUrl,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    contentType: validated.mimeType,
    payloadHash,
  });

  const res = await fetch(objectUrl, {
    method: "PUT",
    headers: signedHeaders,
    body: new Uint8Array(validated.buffer),
  });

  if (!res.ok) {
    throw new Error(`Gagal mengunggah file ke S3/R2 (${res.status}).`);
  }

  return { fileKey };
}

/**
 * Membaca file bukti transfer dari private storage (hanya dipanggil dari route terotorisasi).
 */
export async function readPrivateProofFile(fileKey: string): Promise<Buffer> {
  const safeKey = sanitizeKey(fileKey);
  const provider = getStorageProvider();

  if (provider === "local") {
    const fullPath = path.join(getLocalUploadDir(), safeKey);
    return readFile(fullPath);
  }

  const config = getCloudStorageConfig();

  if (provider === "supabase") {
    const serviceKey = config.secretAccessKey;
    if (!serviceKey) {
      throw new Error(
        "STORAGE_SECRET_ACCESS_KEY (Supabase service_role key) wajib diisi.",
      );
    }
    const downloadUrl = `${config.endpoint}/storage/v1/object/${config.bucket}/${safeKey}`;
    const res = await fetch(downloadUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
      },
    });
    if (!res.ok) {
      throw new Error(`File tidak ditemukan di Supabase Storage (${res.status}).`);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  // S3 / R2
  if (!config.accessKeyId || !config.secretAccessKey) {
    throw new Error(
      "STORAGE_ACCESS_KEY_ID dan STORAGE_SECRET_ACCESS_KEY wajib diisi.",
    );
  }

  const objectUrl = new URL(`${config.endpoint}/${config.bucket}/${safeKey}`);
  const emptyHash = createHash("sha256").update("").digest("hex");
  const signedHeaders = buildS3SignedHeaders({
    method: "GET",
    url: objectUrl,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    payloadHash: emptyHash,
  });

  const res = await fetch(objectUrl, {
    method: "GET",
    headers: signedHeaders,
  });

  if (!res.ok) {
    throw new Error(`File tidak ditemukan di S3/R2 (${res.status}).`);
  }

  return Buffer.from(await res.arrayBuffer());
}
