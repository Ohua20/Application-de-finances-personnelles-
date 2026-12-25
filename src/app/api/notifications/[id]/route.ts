import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const notificationId = Number(id);
  if (!Number.isSafeInteger(notificationId)) return badRequest("Notification invalide.");

  const [deleted] = await db
    .delete(appNotifications)
    .where(and(eq(appNotifications.id, notificationId), eq(appNotifications.userId, user.id)))
    .returning({ id: appNotifications.id });

  if (!deleted) return Response.json({ message: "Notification introuvable." }, { status: 404 });
  return Response.json({ ok: true });
}
