import { sql } from "drizzle-orm";
import { db } from "@/db";
import { sendEmail, passwordChangedEmail } from "@/lib/email";
import { hashPassword } from "better-auth/crypto";
import { isPasswordAllowed, sha256 } from "@/lib/password-reset";
import { createNotification } from "@/lib/notifications";
import { rateLimit } from "@/lib/security-rate-limit";
import { readLimitedJson } from "@/lib/limited-json";

export async function POST(req: Request) {
  const fail = (message: string) => Response.json({ ok: false, message }, { status: 400 });
  const body = await readLimitedJson(req);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[a-f0-9]{64}$/.test(token)) return fail("Session de réinitialisation invalide.");
  if (!isPasswordAllowed(password)) return fail("Le mot de passe doit contenir 8 à 128 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.");
  const tokenHash = sha256(token);
  const limited = await rateLimit(req, "reset-password", tokenHash, 10, 900);
  if (limited) return limited;
  try {
    const valid = await db.execute(sql`select id from password_reset_tokens where token_hash = ${tokenHash} and used_at is null and expires_at > now() limit 1`);
    if (!valid.rows.length) return fail("Ce lien a expiré. Recommence la procédure.");
    const hashed = await hashPassword(password);
    const result = await db.execute(sql`
      with consumed as (
        update password_reset_tokens t set used_at = now()
        where t.token_hash = ${tokenHash} and t.used_at is null and t.expires_at > now()
          and exists (select 1 from "user" u join "account" a on a.user_id = u.id and a.provider_id = 'credential'
            where lower(u.email) = t.email and u.is_active = true and u.deactivated_at is null)
        returning t.email
      ), updated as (
        update "account" a set password = ${hashed}, updated_at = now()
        from "user" u, consumed c
        where a.user_id = u.id and lower(u.email) = c.email and a.provider_id = 'credential'
        returning a.user_id
      ), revoked as (
        delete from "session" s using updated a where s.user_id = a.user_id returning s.id
      )
      select u.id, u.email from "user" u join updated a on a.user_id = u.id
    `);
    const row = result.rows[0] as { id: string; email: string } | undefined;
    if (!row) return fail("Ce lien a expiré. Recommence la procédure.");
    const mail = passwordChangedEmail();
    await sendEmail({ to: row.email, subject: mail.subject, html: mail.html }).catch(() => {});
    await createNotification({ userId: row.id, type: "securite", title: "Mot de passe modifié",
      message: "Ton mot de passe a été modifié. Si ce n'est pas toi, contacte-nous.", link: "/dashboard/profile" }).catch(() => {});
    return Response.json({ ok: true });
  } catch {
    console.error("[password-reset] reset failed");
    return Response.json({ ok: false, message: "Service temporairement indisponible." }, { status: 503 });
  }
}
