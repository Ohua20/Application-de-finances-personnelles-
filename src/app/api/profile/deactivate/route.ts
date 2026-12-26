import { eq } from "drizzle-orm";
import { db } from "@/db";
import { session, user } from "@/db/auth-schema";
import { apiUser, unauthorized } from "@/lib/api-server";

export async function POST() {
  const current = await apiUser();
  if (!current) return unauthorized();
  await db.transaction(async (tx) => {
    await tx.update(user).set({ isActive: false, deactivatedAt: new Date(), updatedAt: new Date() }).where(eq(user.id, current.id));
    await tx.delete(session).where(eq(session.userId, current.id));
  });
  return Response.json({ ok: true });
}
