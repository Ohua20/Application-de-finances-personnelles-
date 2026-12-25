import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";
import { apiUser, unauthorized } from "@/lib/api-server";

const serialize = (n: typeof appNotifications.$inferSelect) => ({
  id: n.id,
  type: n.type,
  title: n.title,
  message: n.message,
  link: n.link,
  is_read: n.isRead,
  created_at: n.createdAt.toISOString(),
});

export async function GET(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const filter = new URL(req.url).searchParams.get("filter");
  const rows = await db
    .select()
    .from(appNotifications)
    .where(
      and(
        eq(appNotifications.userId, user.id),
        filter === "unread" ? eq(appNotifications.isRead, false) : undefined,
      ),
    )
    .orderBy(desc(appNotifications.createdAt))
    .limit(200);

  return Response.json({ notifications: rows.map(serialize) });
}

export async function DELETE() {
  const user = await apiUser();
  if (!user) return unauthorized();

  await db.delete(appNotifications).where(eq(appNotifications.userId, user.id));
  return Response.json({ ok: true });
}
