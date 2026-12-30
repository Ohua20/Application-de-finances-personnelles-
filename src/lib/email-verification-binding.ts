import { timingSafeEqual } from "node:crypto";
import { securityDigest } from "@/lib/security-rate-limit";

const name = new URL(process.env.BETTER_AUTH_URL!).protocol === "https:" ? "__Host-anibudget_email_verify" : "anibudget_email_verify";
const lifetime = 3600;
const secure = () => new URL(process.env.BETTER_AUTH_URL!).protocol === "https:" ? "; Secure" : "";
const signature = (email: string, expires: number) => securityDigest("email-verify:" + email.toLowerCase() + ":" + expires);

export function verificationCookie(email: string) {
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  return name + "=" + expires + "." + signature(email, expires) +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + lifetime + secure();
}
export function clearVerificationCookie() {
  return name + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + secure();
}
export function matchesVerificationCookie(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    if (token.length > 4096) return false;
    // Cette lecture sert uniquement à lier le navigateur. Better Auth vérifie ensuite la signature du jeton.
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { email?: unknown };
    const cookie = request.headers.get("cookie")?.split(";").map((s) => s.trim())
      .find((s) => s.startsWith(name + "="))?.slice(name.length + 1) ?? "";
    const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(cookie);
    if (!match || typeof payload.email !== "string" || Number(match[1]) <= Date.now() / 1000) return false;
    const actual = Buffer.from(match[2], "hex");
    const expected = Buffer.from(signature(payload.email, Number(match[1])), "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch { return false; }
}
