import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetCodes } from "@/db/schema";
import { MAX_CODE_ATTEMPTS, TOKEN_TTL_MS, generateToken, hashEquals, sha256 } from "@/lib/password-reset";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";

export async function POST(req: Request) {
  const fail = () => Response.json({ ok: false, message: "Code invalide ou expiré. Demande un nouveau code." }, { status: 400 });
  const body = await readLimitedJson(req);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (email.length > 255 || !/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code)) return fail();
  const limited = await rateLimit(req, "reset-verify", email, 10, 900);
  if (limited) return limited;
  try {
    const [candidate] = await db.select({ id: passwordResetCodes.id }).from(passwordResetCodes)
      .where(and(eq(passwordResetCodes.email, email), isNull(passwordResetCodes.consumedAt)))
      .orderBy(desc(passwordResetCodes.id)).limit(1);
    if (!candidate) return fail();
    const [row] = await db.update(passwordResetCodes)
      .set({ attempts: sql`${passwordResetCodes.attempts} + 1` })
      .where(and(eq(passwordResetCodes.id, candidate.id), isNull(passwordResetCodes.consumedAt),
        gt(passwordResetCodes.expiresAt, new Date()), lt(passwordResetCodes.attempts, MAX_CODE_ATTEMPTS))).returning();
    if (!row || !hashEquals(row.codeHash, email, code)) return fail();
    const token = generateToken();
    const result = await db.execute(sql`
      with consumed as (
        update password_reset_codes set consumed_at = now()
        where id = ${row.id} and consumed_at is null and expires_at > now()
        returning email
      )
      insert into password_reset_tokens (email, token_hash, expires_at)
      select email, ${sha256(token)}, now() + ${TOKEN_TTL_MS} * interval '1 millisecond' from consumed
      returning id
    `);
    if (!result.rows.length) return fail();
    return Response.json({ ok: true, resetToken: token }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("[password-reset] verify failed");
    return Response.json({ ok: false, message: "Service temporairement indisponible." }, { status: 503 });
  }
}
