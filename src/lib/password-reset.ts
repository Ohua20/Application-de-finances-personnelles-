import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { securityDigest } from "@/lib/security-rate-limit";

// Règles identiques à l'inscription (cf. passwordChecks dans auth-form.tsx)
export function isPasswordAllowed(password: string): boolean {
  return (
    password.length >= 8 &&
    password.length <= 128 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const codeDigest = (email: string, code: string) => securityDigest("reset-code:" + email + ":" + code);
export const hashEquals = (hash: string, email: string, value: string) => {
  const a = Buffer.from(hash, "utf8");
  const b = Buffer.from(codeDigest(email, value), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
};

// Code à 6 chiffres, générateur cryptographiquement sûr
export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export const generateToken = () => randomBytes(32).toString("hex");

export const CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_DELAY_MS = 60 * 1000; // 60 s entre deux envois
export const MAX_CODES_PER_HOUR = 3;
