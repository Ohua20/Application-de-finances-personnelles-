import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";
import { apiUser, unauthorized } from "@/lib/api-server";

export async function PATCH() {
  const user = await apiUser();
  if (!user) return unauthorized();

  await db
    .update(appNotifications)
    .set({ isRead: true, updatedAt: new Date() })
    .where(and(eq(appNotifications.userId, user.id), eq(appNotifications.isRead, false)));

  return Response.json({ ok: true });
}
