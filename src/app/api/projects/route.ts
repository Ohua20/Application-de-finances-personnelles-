import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectCheckins, projects } from "@/db/schema";
import {
  addMonthsClamped, apiUser, badRequest, checkinsFor, monthsBetween,
  serializeProject, toDate, todayDate, unauthorized,
} from "@/lib/api-server";

export async function GET() {
  const user = await apiUser();
  if (!user) return unauthorized();

  const rows = await db.select().from(projects).where(eq(projects.userId, user.id));
  const checkins = await checkinsFor(rows.map((p) => p.id));

  return Response.json({
    projects: rows.map((p) => serializeProject(p, checkins.get(p.id) ?? [])),
  });
}

const PERIOD_LABEL: Record<string, string> = { weekly: "Semaine", monthly: "Mois", yearly: "Année" };

export async function POST(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const target = Number(body.target_amount);
  const months = Number(body.duration_months);
  const periodType = String(body.period_type ?? "monthly");

  if (!name || name.length > 100) return badRequest("Donne un nom à ton projet.");
  if (!Number.isFinite(target) || target <= 0 || target > 9999999999) return badRequest("Montant cible invalide.");
  if (!["weekly", "monthly", "yearly"].includes(periodType)) return badRequest("Période invalide.");
  if (!Number.isInteger(months) || months < 1 || months > 120) return badRequest("Durée invalide.");

  // Même calcul que le serveur mobile : date cible = aujourd'hui + duration_months
  const start = todayDate();
  const targetDate = addMonthsClamped(start, months);
  const spanMonths = monthsBetween(start, targetDate);
  const periods =
    periodType === "weekly"
      ? Math.max(1, Math.floor((targetDate.getTime() - start.getTime()) / 86400000 / 7))
      : periodType === "yearly"
        ? Math.max(1, Math.floor(spanMonths / 12))
        : spanMonths;
  const totalPeriods = Math.min(periods, 32767);

  const [project] = await db
    .insert(projects)
    .values({
      userId: user.id,
      name,
      targetAmount: target,
      targetDate: toDate(targetDate),
      durationMonths: spanMonths,
      periodType: periodType as "weekly" | "monthly" | "yearly",
      totalPeriods,
      status: "active",
    })
    .returning();

  const checkins = Array.from({ length: totalPeriods }, (_, index) => {
    const periodIndex = index + 1;
    const due = new Date(start);
    if (periodType === "weekly") due.setDate(due.getDate() + 7 * periodIndex);
    else if (periodType === "yearly") due.setFullYear(due.getFullYear() + periodIndex);
    else due.setTime(addMonthsClamped(start, periodIndex).getTime());
    return {
      projectId: project.id,
      periodIndex,
      periodLabel: `${PERIOD_LABEL[periodType]} ${periodIndex}`,
      dueDate: toDate(due),
    };
  });

  try {
    if (checkins.length) await db.insert(projectCheckins).values(checkins);
  } catch (e) {
    await db.delete(projects).where(eq(projects.id, project.id));
    throw e;
  }

  return Response.json({ project: serializeProject(project, checkins.map((c, i) => ({
    id: 0, projectId: project.id, periodIndex: c.periodIndex, periodLabel: c.periodLabel,
    dueDate: c.dueDate, isDone: false, checkedAt: null,
    createdAt: new Date(), updatedAt: new Date(),
  }))) });
}
