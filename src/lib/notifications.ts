// Notifications in-app : création côté serveur (dédupliquée) et helpers partagés.
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appNotifications } from "@/db/schema";

export const NOTIFICATION_TYPES = ["bienvenue", "budget", "objectif", "conseil", "bilan", "securite"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
};

// Insère une notification sauf si une notification identique (même type + titre + message)
// existe déjà pour cet utilisateur — évite les doublons pour un même événement.
export async function createNotification({ userId, type, title, message, link }: CreateNotificationInput) {
  const [existing] = await db
    .select({ id: appNotifications.id })
    .from(appNotifications)
    .where(
      and(
        eq(appNotifications.userId, userId),
        eq(appNotifications.type, type),
        eq(appNotifications.title, title),
        eq(appNotifications.message, message),
      ),
    )
    .limit(1);
  if (existing) return null;

  const [row] = await db
    .insert(appNotifications)
    .values({ userId, type, title, message, link: link ?? null })
    .returning({ id: appNotifications.id });
  return row ?? null;
}
