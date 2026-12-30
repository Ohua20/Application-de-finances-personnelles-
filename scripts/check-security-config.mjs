import "dotenv/config";
import { neon } from "@neondatabase/serverless";

const secretOk = (process.env.BETTER_AUTH_SECRET ?? "").length >= 32;
let urlOk = false;
try {
  const url = new URL(process.env.BETTER_AUTH_URL);
  urlOk = url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
} catch {}
let databaseOk = false;
try {
  const query = neon(process.env.DATABASE_URL);
  const rows = await query.query(
    "select coalesce(bool_and(has_table_privilege(current_user, to_regclass('public.security_rate_limits'), privilege)), false) as allowed from unnest(array['SELECT','INSERT','UPDATE','DELETE']) as privilege"
  );
  databaseOk = rows[0]?.allowed === true;
} catch {
  console.error("Vérification des droits de la base impossible.");
}
console.log({ secretOk, urlOk, databaseOk });
if (!secretOk || !urlOk || !databaseOk) process.exitCode = 1;
