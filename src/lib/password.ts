import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Menghasilkan password sementara acak yang aman secara kriptografis.
 * Menghindari karakter ambigu (0/O, 1/l/I) agar mudah disalin/diketik klien.
 */
export function generateTemporaryPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;

  const targetLength = Math.max(length, 10);
  const bytes = randomBytes(targetLength * 2);

  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];

  for (let i = 4; i < targetLength; i++) {
    chars.push(all[bytes[i] % all.length]);
  }

  // Fisher-Yates shuffle menggunakan sisa random bytes
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[targetLength + i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
