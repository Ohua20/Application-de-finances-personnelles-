import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { apiUser, badRequest, projectWithCheckins, unauthorized } from "@/lib/api-server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isSafeInteger(projectId)) return badRequest("Projet invalide.");

  const project = await projectWithCheckins(projectId, user.id);
  if (!project) return Response.json({ message: "Projet introuvable." }, { status: 404 });
  return Response.json({ project });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isSafeInteger(projectId)) return badRequest("Projet invalide.");

  await db.delete(projects).where(and(eq(projects.id, projectId), eq(projects.userId, user.id)));
  return Response.json({ ok: true });
}
