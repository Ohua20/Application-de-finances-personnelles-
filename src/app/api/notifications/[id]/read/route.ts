import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const notificationId = Number(id);
  if (!Number.isSafeInteger(notificationId)) return badRequest("Notification invalide.");

  const [updated] = await db
    .update(appNotifications)
    .set({ isRead: true, updatedAt: new Date() })
    .where(and(eq(appNotifications.id, notificationId), eq(appNotifications.userId, user.id)))
    .returning({ id: appNotifications.id });

  if (!updated) return Response.json({ message: "Notification introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
