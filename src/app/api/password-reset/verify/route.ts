import { and, eq, desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetCodes, passwordResetTokens } from "@/db/schema";
import {
  MAX_CODE_ATTEMPTS, TOKEN_TTL_MS, generateToken, hashEquals, sha256,
} from "@/lib/password-reset";

export async function POST(req: Request) {
  try {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const code = String(body.code ?? "").trim();

  const fail = (message: string, status = 400) => Response.json({ ok: false, message }, { status });
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code)) {
    return fail("Code invalide. Vérifie les 6 chiffres reçus par e-mail.");
  }

  // Dernier code non consommé pour cet e-mail
  const [row] = await db
    .select()
    .from(passwordResetCodes)
    .where(and(eq(passwordResetCodes.email, email), isNull(passwordResetCodes.consumedAt)))
    .orderBy(desc(passwordResetCodes.id))
    .limit(1);

  if (!row) return fail("Code expiré, clique sur Renvoyer le code.");
  if (row.attempts >= MAX_CODE_ATTEMPTS) {
    await db.update(passwordResetCodes).set({ consumedAt: new Date() }).where(eq(passwordResetCodes.id, row.id));
    return fail("Trop d'essais. Demande un nouveau code.");
  }
  if (row.expiresAt.getTime() < Date.now()) {
    return fail("Code expiré, clique sur Renvoyer le code.");
  }

  if (!hashEquals(row.codeHash, code)) {
    const attempts = row.attempts + 1;
    const exhausted = attempts >= MAX_CODE_ATTEMPTS;
    await db
      .update(passwordResetCodes)
      .set({ attempts, ...(exhausted ? { consumedAt: new Date() } : {}) })
      .where(eq(passwordResetCodes.id, row.id));
    return fail(exhausted ? "Trop d'essais. Demande un nouveau code." : "Ce code n'est pas bon, essaie encore.");
  }

  // Code correct : consommation + émission d'un token temporaire (10 min, usage unique)
  const now = new Date();
  await db.update(passwordResetCodes).set({ consumedAt: now }).where(eq(passwordResetCodes.id, row.id));

  const token = generateToken();
  await db.insert(passwordResetTokens).values({
    email,
    tokenHash: sha256(token),
    expiresAt: new Date(now.getTime() + TOKEN_TTL_MS),
  });

  return Response.json({ ok: true, resetToken: token });
  } catch (e) {
    console.error("[password-reset] verify:", e);
    return Response.json({ ok: false, message: "Une erreur est survenue. Réessaie dans un instant." }, { status: 500 });
  }
}
