import { createHmac, randomInt } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export function securityDigest(value: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Security secret is not configured");
  return createHmac("sha256", secret).update(value).digest("hex");
}

// N’utiliser un en-tête IP que si le proxy d’hébergement le contrôle.
function clientKey(request: Request) {
  const header = process.env.TRUSTED_CLIENT_IP_HEADER || (process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "");
  return header ? (request.headers.get(header)?.split(",")[0].trim().slice(0, 100) || "unknown") : "unknown";
}

async function hit(key: string, limit: number, seconds: number) {
  const digest = securityDigest("rate:" + key);
  const [row] = (await db.execute(sql`
    insert into security_rate_limits (key, hits, expires_at)
    values (${digest}, 1, now() + ${seconds} * interval '1 second')
    on conflict (key) do update set
      hits = case when security_rate_limits.expires_at <= now() then 1 else least(security_rate_limits.hits + 1, 32767) end,
      expires_at = case when security_rate_limits.expires_at <= now() then excluded.expires_at else security_rate_limits.expires_at end
    returning hits
  `)).rows as { hits: number }[];
  // Purge occasionnelle des compteurs expirés.
  if (randomInt(100) === 0) {
    await db.execute(sql`delete from security_rate_limits where expires_at < now() - interval '1 day'`).catch(() => {});
  }
  return row.hits <= limit;
}

export async function rateLimit(request: Request, scope: string, identity: string, limit: number, seconds: number) {
  try {
    const ipAllowed = await hit(scope + ":ip:" + clientKey(request), Math.max(60, limit * 10), seconds);
    if (!ipAllowed) return Response.json({ message: "Trop de tentatives. Réessayez plus tard." }, {
      status: 429, headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
    });
    const identityAllowed = await hit(scope + ":identity:" + identity.toLowerCase().slice(0, 255), limit, seconds);
    if (ipAllowed && identityAllowed) return null;
    return Response.json({ message: "Trop de tentatives. Réessayez plus tard." }, {
      status: 429, headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ message: "Service temporairement indisponible." }, { status: 503 });
  }
}
