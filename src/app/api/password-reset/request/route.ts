import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { passwordResetCodes, passwordResetTokens } from "@/db/schema";
import { sendEmail, passwordCodeEmail } from "@/lib/email";
import { CODE_TTL_MS, codeDigest, generateCode } from "@/lib/password-reset";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";

export async function POST(req: Request) {
  const respond = () => Response.json({ ok: true, message: "Si cette adresse est liée à un compte, tu vas recevoir un code. Pense à regarder tes spams." });
  const body = await readLimitedJson(req);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 255 || !/^\S+@\S+\.\S+$/.test(email)) return respond();
  const limited = await rateLimit(req, "reset-request", email, 3, 3600);
  if (limited) return limited;
  const cooldown = await rateLimit(req, "reset-cooldown", email, 1, 60);
  if (cooldown) return cooldown;
  try {
    const [account] = await db.select({ id: user.id }).from(user)
      .where(and(eq(user.email, email), eq(user.isActive, true), isNull(user.deactivatedAt))).limit(1);
    if (!account) return respond();
    const code = generateCode();
    const now = new Date();
    await db.batch([
      db.update(passwordResetCodes).set({ consumedAt: now }).where(and(eq(passwordResetCodes.email, email), isNull(passwordResetCodes.consumedAt))),
      db.update(passwordResetTokens).set({ usedAt: now }).where(and(eq(passwordResetTokens.email, email), isNull(passwordResetTokens.usedAt))),
      db.insert(passwordResetCodes).values({ email, codeHash: codeDigest(email, code), expiresAt: new Date(now.getTime() + CODE_TTL_MS) }),
    ]);
    const mail = passwordCodeEmail(code);
    await sendEmail({ to: email, subject: mail.subject, html: mail.html });
  } catch { console.error("[password-reset] request failed"); }
  return respond();
}
