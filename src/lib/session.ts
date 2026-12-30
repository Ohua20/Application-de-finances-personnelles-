import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { session, user } from "@/db/auth-schema";

export async function getCurrentSession() {
  const sessionData = await auth.api.getSession({ headers: await headers() });
  const currentUser = sessionData?.user;
  if (!sessionData || !currentUser) return sessionData;

  // Un compte désactivé par l'administration ne doit plus avoir de session active.
  const [account] = await db
    .select({ isActive: user.isActive, deactivatedAt: user.deactivatedAt, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.id, currentUser.id))
    .limit(1);
  if (!account) return null;
  if (!account.emailVerified) return null;
  if (!account.isActive || account.deactivatedAt) {
    await db.delete(session).where(eq(session.userId, currentUser.id));
    return null;
  }
  return sessionData;
}

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session;
}
