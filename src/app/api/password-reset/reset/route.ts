import { and, eq, desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { account, session, user } from "@/db/auth-schema";
import { passwordResetCodes, passwordResetTokens } from "@/db/schema";
import { sendEmail, passwordChangedEmail } from "@/lib/email";
import { hashPassword } from "better-auth/crypto";
import { isPasswordAllowed, sha256 } from "@/lib/password-reset";
import { createNotification } from "@/lib/notifications";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = String(body.token ?? "");
  const password = String(body.password ?? "");

  const fail = (message: string, status = 400) => Response.json({ ok: false, message }, { status });

  if (!token) return fail("Session de réinitialisation invalide. Recommence la procédure.");
  if (!isPasswordAllowed(password)) {
    return fail("Le mot de passe doit contenir 8 caractères minimum, une majuscule, une minuscule, un chiffre et un caractère spécial.");
  }

  const tokenHash = sha256(token);
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.tokenHash, tokenHash), isNull(passwordResetTokens.usedAt)))
    .orderBy(desc(passwordResetTokens.id))
    .limit(1);

  if (!row || row.expiresAt.getTime() < Date.now()) {
    return fail("Ce lien a expiré. Recommence la procédure depuis le début.");
  }

  const [accountUser] = await db.select().from(user).where(eq(user.email, row.email)).limit(1);
  if (!accountUser) return fail("Compte introuvable.", 404);

  // Hachage identique à Better Auth (scrypt) → le login fonctionne ensuite
  const hashed = await hashPassword(password);
  await db
    .update(account)
    .set({ password: hashed, updatedAt: new Date() })
    .where(and(eq(account.userId, accountUser.id), eq(account.providerId, "credential")));

  // Invalider le token, tous les codes et toutes les sessions existantes
  const now = new Date();
  await db.update(passwordResetTokens).set({ usedAt: now }).where(eq(passwordResetTokens.id, row.id));
  await db
    .update(passwordResetCodes)
    .set({ consumedAt: now })
    .where(and(eq(passwordResetCodes.email, row.email), isNull(passwordResetCodes.consumedAt)));
  await db.delete(session).where(eq(session.userId, accountUser.id));

  const mail = passwordChangedEmail();
  await sendEmail({ to: row.email, subject: mail.subject, html: mail.html });

  await createNotification({
    userId: accountUser.id,
    type: "securite",
    title: "Mot de passe modifié",
    message: "Ton mot de passe a été modifié. Si ce n'est pas toi, contacte-nous.",
    link: "/dashboard/profile",
  }).catch(() => {});

  return Response.json({ ok: true });
}
