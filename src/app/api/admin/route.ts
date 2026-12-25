import { and, count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { session, user } from "@/db/auth-schema";
import { budgets, projects } from "@/db/schema";
import { getAdminSession } from "@/lib/admin";

export async function GET(request: Request) {
  const adminSession = await getAdminSession();
  if (!adminSession) return Response.json({ message: "Accès réservé à l’administration." }, { status: 403 });

  const search = new URL(request.url).searchParams.get("q")?.trim();
  const where = search
    ? or(ilike(user.name, `%${search}%`), ilike(user.email, `%${search}%`), ilike(user.username, `%${search}%`))
    : undefined;

  const [users, [usersTotal], [activeTotal], [bannedTotal], [budgetTotal], [projectTotal]] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, username: user.username, role: user.role, isActive: user.isActive, banned: user.banned, createdAt: user.createdAt })
      .from(user).where(where).orderBy(desc(user.createdAt)).limit(100),
    db.select({ value: count() }).from(user),
    db.select({ value: count() }).from(user).where(eq(user.isActive, true)),
    db.select({ value: count() }).from(user).where(eq(user.banned, true)),
    db.select({ value: count() }).from(budgets),
    db.select({ value: count() }).from(projects),
  ]);

  const userIds = users.map((u) => u.id);
  const sessions = userIds.length
    ? await db.select({ userId: session.userId, value: count() }).from(session).where(inArray(session.userId, userIds)).groupBy(session.userId)
    : [];
  const sessionCounts = new Map(sessions.map((s) => [s.userId, s.value]));

  return Response.json({
    stats: { users: usersTotal.value, active: activeTotal.value, banned: bannedTotal.value, budgets: budgetTotal.value, projects: projectTotal.value },
    users: users.map((u) => ({ ...u, activeSessions: sessionCounts.get(u.id) ?? 0 })),
  });
}

export async function PATCH(request: Request) {
  const adminSession = await getAdminSession();
  if (!adminSession) return Response.json({ message: "Accès réservé à l’administration." }, { status: 403 });
  const body = await request.json().catch(() => null) as { id?: string; action?: string; reason?: string } | null;
  if (!body?.id || !["activate", "deactivate", "ban", "unban", "promote", "demote"].includes(body.action ?? "")) {
    return Response.json({ message: "Action ou utilisateur invalide." }, { status: 400 });
  }
  if (body.id === adminSession.user.id && ["deactivate", "ban", "demote"].includes(body.action!)) {
    return Response.json({ message: "Vous ne pouvez pas désactiver, bannir ou rétrograder votre propre compte." }, { status: 400 });
  }
  const [target] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, body.id)).limit(1);
  if (!target) return Response.json({ message: "Utilisateur introuvable." }, { status: 404 });
  if (target.role === "admin" && ["deactivate", "ban", "demote"].includes(body.action!)) {
    const [{ value: admins }] = await db.select({ value: count() }).from(user).where(and(eq(user.role, "admin"), eq(user.isActive, true)));
    if (admins <= 1) return Response.json({ message: "Impossible de désactiver le dernier administrateur actif." }, { status: 400 });
  }

  const changes = {
    activate: { isActive: true }, deactivate: { isActive: false },
    ban: { banned: true, banReason: body.reason?.trim() || "Désactivé par l’administration." },
    unban: { banned: false, banReason: null, banExpires: null },
    promote: { role: "admin" }, demote: { role: "user" },
  } as const;
  await db.update(user).set({ ...changes[body.action as keyof typeof changes], updatedAt: new Date() }).where(eq(user.id, target.id));
  if (["deactivate", "ban"].includes(body.action!)) await db.delete(session).where(eq(session.userId, target.id));
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const adminSession = await getAdminSession();
  if (!adminSession) return Response.json({ message: "Accès réservé à l’administration." }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return Response.json({ message: "Utilisateur invalide." }, { status: 400 });
  if (id === adminSession.user.id) return Response.json({ message: "Vous ne pouvez pas supprimer votre propre compte ici." }, { status: 400 });
  const [target] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, id)).limit(1);
  if (!target) return Response.json({ message: "Utilisateur introuvable." }, { status: 404 });
  if (target.role === "admin") {
    const [{ value: admins }] = await db.select({ value: count() }).from(user).where(eq(user.role, "admin"));
    if (admins <= 1) return Response.json({ message: "Impossible de supprimer le dernier administrateur." }, { status: 400 });
  }
  await db.delete(user).where(eq(user.id, id));
  return Response.json({ ok: true });
}
