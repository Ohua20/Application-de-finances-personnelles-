import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projectCheckins, projects } from "@/db/schema";
import { apiUser, badRequest, projectWithCheckins, unauthorized } from "@/lib/api-server";
import { createNotification } from "@/lib/notifications";

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string; checkinId: string }> },
) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id, checkinId } = await params;
  const projectId = Number(id);
  const cid = Number(checkinId);
  if (!Number.isSafeInteger(projectId) || !Number.isSafeInteger(cid)) return badRequest("Élément invalide.");

  const [project] = await db
    .select({ id: projects.id, status: projects.status, name: projects.name, totalPeriods: projects.totalPeriods })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, user.id)))
    .limit(1);
  if (!project || project.status === "cancelled") {
    return Response.json({ message: "Projet introuvable." }, { status: 404 });
  }

  const [checkin] = await db
    .select({ id: projectCheckins.id, isDone: projectCheckins.isDone })
    .from(projectCheckins)
    .where(and(eq(projectCheckins.id, cid), eq(projectCheckins.projectId, project.id)))
    .limit(1);
  if (!checkin) return Response.json({ message: "Période introuvable." }, { status: 404 });

  const isDone = !checkin.isDone;
  await db
    .update(projectCheckins)
    .set({ isDone, checkedAt: isDone ? new Date() : null, updatedAt: new Date() })
    .where(eq(projectCheckins.id, checkin.id));

  const remaining = await db
    .select({ id: projectCheckins.id })
    .from(projectCheckins)
    .where(and(eq(projectCheckins.projectId, project.id), eq(projectCheckins.isDone, false)))
    .limit(1);
  await db
    .update(projects)
    .set({ status: remaining.length ? "active" : "completed", updatedAt: new Date() })
    .where(eq(projects.id, project.id));

  // Notifications de jalons : 50 % atteint puis objectif terminé (dédoublonnées)
  if (isDone) {
    const doneRows = await db
      .select({ id: projectCheckins.id })
      .from(projectCheckins)
      .where(and(eq(projectCheckins.projectId, project.id), eq(projectCheckins.isDone, true)));
    const doneCount = doneRows.length;
    const total = Math.max(1, project.totalPeriods);
    const link = `/dashboard/projects/${project.id}`;
    const jobs: Promise<unknown>[] = [];
    if (doneCount * 2 >= total && (doneCount - 1) * 2 < total) {
      jobs.push(createNotification({
        userId: user.id,
        type: "objectif",
        title: "Objectif à moitié atteint",
        message: `Tu as atteint 50 % de ton objectif « ${project.name} ». Continue comme ça !`,
        link,
      }));
    }
    if (remaining.length === 0) {
      jobs.push(createNotification({
        userId: user.id,
        type: "objectif",
        title: "Objectif terminé",
        message: `Félicitations, tu as atteint ton objectif « ${project.name} » !`,
        link,
      }));
    }
    await Promise.all(jobs.map((p) => p.catch(() => {})));
  }

  const full = await projectWithCheckins(project.id, user.id);
  return Response.json({ project: full });
}
