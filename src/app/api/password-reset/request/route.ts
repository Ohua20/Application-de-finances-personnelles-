import { headers } from "next/headers";
import { and, eq, gt, isNull, gte, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { passwordResetCodes } from "@/db/schema";
import { sendEmail, passwordCodeEmail } from "@/lib/email";
import { CODE_TTL_MS, MAX_CODES_PER_HOUR, RESEND_DELAY_MS, generateCode, sha256 } from "@/lib/password-reset";

const NEUTRAL_MESSAGE =
  "Si cette adresse est liée à un compte, tu vas recevoir un code. Pense à regarder tes spams.";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();

  // Réponse toujours identique, que le compte existe ou non (anti-énumération)
  const respond = () => Response.json({ ok: true, message: NEUTRAL_MESSAGE });

  if (!/^\S+@\S+\.\S+$/.test(email)) return respond();

  try {
    const [account] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    if (!account) return respond();

    const hdrs = await headers();
    const ip = (hdrs.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const now = new Date();
    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Limites : 3 codes/heure par e-mail et par IP, renvoi impossible avant 60 s
    const [{ count: emailCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(passwordResetCodes)
      .where(and(eq(passwordResetCodes.email, email), gte(passwordResetCodes.createdAt, hourAgo)));
    const [{ count: ipCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(passwordResetCodes)
      .where(and(eq(passwordResetCodes.ip, ip), gte(passwordResetCodes.createdAt, hourAgo)));
    const [last] = await db
      .select({ createdAt: passwordResetCodes.createdAt })
      .from(passwordResetCodes)
      .where(eq(passwordResetCodes.email, email))
      .orderBy(desc(passwordResetCodes.id))
      .limit(1);

    if (emailCount >= MAX_CODES_PER_HOUR || ipCount >= MAX_CODES_PER_HOUR) return respond();
    if (last && now.getTime() - last.createdAt.getTime() < RESEND_DELAY_MS) return respond();

    const code = generateCode();

    // Un nouveau code invalide les précédents
    await db
      .update(passwordResetCodes)
      .set({ consumedAt: now })
      .where(and(eq(passwordResetCodes.email, email), isNull(passwordResetCodes.consumedAt)));

    await db.insert(passwordResetCodes).values({
      email,
      codeHash: sha256(code),
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      ip,
    });

    const mail = passwordCodeEmail(code);
    await sendEmail({ to: email, subject: mail.subject, html: mail.html });
  } catch (e) {
    // Ne jamais révéler d'erreur interne : la réponse reste neutre
    console.error("[password-reset] request:", e);
  }

  return respond();
}
