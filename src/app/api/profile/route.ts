import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";

export async function GET() {
  const current = await apiUser();
  if (!current) return unauthorized();
  const [profile] = await db.select({
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  }).from(user).where(eq(user.id, current.id)).limit(1);
  if (!profile) return unauthorized();
  return Response.json({ profile }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const current = await apiUser();
  if (!current) return unauthorized();

  const body = await req.json().catch(() => ({}));
  // Le client envoie { name: nom, firstname: prénom, username: pseudo }
  const lastName = String(body.name ?? "").trim();
  const firstName = String(body.firstname ?? "").trim();
  const username = String(body.username ?? "").trim();

  if (!lastName || !firstName || !username || lastName.length > 100 || firstName.length > 100) {
    return badRequest("Le nom, le prénom et le pseudo sont obligatoires.");
  }
  if (!/^[a-zA-Z0-9_.]{3,50}$/.test(username)) {
    return Response.json({ errors: { username: ["Le pseudo doit contenir 3 à 50 lettres, chiffres, points ou tirets bas."] } }, { status: 422 });
  }

  const duplicate = await db
    .select({ id: user.id })
    .from(user)
    .where(and(sql`lower(${user.username}) = lower(${username})`, ne(user.id, current.id)))
    .limit(1);
  if (duplicate.length) {
    return Response.json({ errors: { username: ["Ce pseudo est déjà utilisé."] } }, { status: 422 });
  }

  const [updated] = await db
    .update(user)
    .set({ firstName, lastName, username, name: `${firstName} ${lastName}`, updatedAt: new Date() })
    .where(eq(user.id, current.id))
    .returning({ firstName: user.firstName, lastName: user.lastName, username: user.username, email: user.email, createdAt: user.createdAt });

  return Response.json({ ok: true, profile: updated }, { headers: { "Cache-Control": "no-store" } });
}
