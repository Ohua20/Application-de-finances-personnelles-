import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";
import { apiUser, unauthorized } from "@/lib/api-server";

export async function GET() {
  const user = await apiUser();
  if (!user) return unauthorized();

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(appNotifications)
    .where(and(eq(appNotifications.userId, user.id), eq(appNotifications.isRead, false)));

  return Response.json({ count });
}
