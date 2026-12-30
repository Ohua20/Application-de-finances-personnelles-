"use server";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { budgets, budgetItems, expenseCategories, projectCheckins, projects, userSettings } from "@/db/schema";
import { user } from "@/db/auth-schema";
import { requireUser } from "@/lib/session";
import { createNotification } from "@/lib/notifications";

const budgetInput = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  salary: z.coerce.number().min(0).max(9999999999),
});

function getToday() {
  const value = new Date();
  value.setHours(0, 0, 0, 0);
  return value;
}

function toDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addMonthsClamped(value: Date, months: number) {
  const day = value.getDate();
  const result = new Date(value.getFullYear(), value.getMonth() + months, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export async function saveBudget(formData: FormData) {
  const session = await requireUser();
  const parsed = budgetInput.safeParse({
    month: formData.get("month"),
    year: formData.get("year"),
    salary: formData.get("salary"),
  });
  if (!parsed.success) redirect("/budgets?error=invalid");

  const categoryRows = await db
    .select({ id: expenseCategories.id })
    .from(expenseCategories)
    .where(and(
      eq(expenseCategories.isActive, true),
      or(isNull(expenseCategories.userId), eq(expenseCategories.userId, session.user.id)),
    ));

  const items = categoryRows.map(({ id }) => {
    const raw = formData.get(`category_${id}`);
    const amount = raw === null || raw === "" ? 0 : Number(raw);
    return { budgetId: 0, categoryId: id, amount };
  });
  if (items.some(({ amount }) => !Number.isFinite(amount) || amount < 0 || amount > 9999999999)) {
    redirect("/budgets?error=amount");
  }

  const [budget] = await db
    .insert(budgets)
    .values({ userId: session.user.id, month: parsed.data.month, year: parsed.data.year, monthlySalary: parsed.data.salary, status: "active" })
    .onConflictDoUpdate({
      target: [budgets.userId, budgets.month, budgets.year],
      set: { monthlySalary: parsed.data.salary, status: "active", updatedAt: new Date() },
    })
    .returning({ id: budgets.id });

  if (items.length > 0) {
    await db
      .insert(budgetItems)
      .values(items.map(({ categoryId, amount }) => ({ budgetId: budget.id, categoryId, amount })))
      .onConflictDoUpdate({
        target: [budgetItems.budgetId, budgetItems.categoryId],
        set: { amount: sql`excluded.amount`, updatedAt: new Date() },
      });
  }

  revalidatePath("/");
  revalidatePath("/budgets");
  revalidatePath("/history");
  redirect("/budgets?saved=1");
}

const projectInput = z.object({
  name: z.string().trim().min(1).max(100),
  targetAmount: z.coerce.number().min(1).max(9999999999),
  periodType: z.enum(["weekly", "monthly", "yearly"]),
  durationMonths: z.coerce.number().int().min(1).max(120).optional(),
  targetDate: z.string().optional(),
});

function monthsBetween(start: Date, end: Date) {
  let months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (end.getDate() < start.getDate()) months -= 1;
  return Math.max(1, months);
}

export async function createProject(formData: FormData) {
  const session = await requireUser();
  const rawDate = String(formData.get("targetDate") ?? "").trim();
  const duration = formData.get("durationMonths");
  const parsed = projectInput.safeParse({
    name: formData.get("name"),
    targetAmount: formData.get("targetAmount"),
    periodType: formData.get("periodType"),
    durationMonths: duration ? duration : undefined,
    targetDate: rawDate || undefined,
  });
  if (!parsed.success || (!parsed.data.targetDate && !parsed.data.durationMonths)) redirect("/projects?error=invalid");

  const start = getToday();
  const targetDate = parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T00:00:00`) : new Date(start);
  if (!parsed.data.targetDate && parsed.data.durationMonths) targetDate.setMonth(targetDate.getMonth() + parsed.data.durationMonths);
  if (Number.isNaN(targetDate.getTime()) || targetDate <= start || targetDate > addMonthsClamped(start, 120)) redirect("/projects?error=date");

  const months = Math.min(32767, monthsBetween(start, targetDate));
  const periods = parsed.data.periodType === "weekly"
    ? Math.max(1, Math.floor((targetDate.getTime() - start.getTime()) / 86400000 / 7))
    : parsed.data.periodType === "yearly"
      ? Math.max(1, Math.floor(months / 12))
      : months;
  const totalPeriods = Math.min(periods, 32767);

  const [project] = await db.insert(projects).values({
    userId: session.user.id,
    name: parsed.data.name,
    targetAmount: parsed.data.targetAmount,
    targetDate: toDate(targetDate),
    durationMonths: months,
    periodType: parsed.data.periodType,
    totalPeriods,
    status: "active",
  }).returning({ id: projects.id });

  const checkins = Array.from({ length: totalPeriods }, (_, index) => {
    const periodIndex = index + 1;
    const due = new Date(start);
    if (parsed.data.periodType === "weekly") due.setDate(due.getDate() + 7 * periodIndex);
    else if (parsed.data.periodType === "yearly") due.setFullYear(due.getFullYear() + periodIndex);
    else {
      const clamped = addMonthsClamped(start, periodIndex);
      due.setTime(clamped.getTime());
    }
    return {
      projectId: project.id,
      periodIndex,
      periodLabel: `${parsed.data.periodType === "weekly" ? "Semaine" : parsed.data.periodType === "yearly" ? "Année" : "Mois"} ${periodIndex}`,
      dueDate: toDate(due),
    };
  });
  try {
    if (checkins.length) await db.insert(projectCheckins).values(checkins);
  } catch (error) {
    await db.delete(projects).where(and(eq(projects.id, project.id), eq(projects.userId, session.user.id)));
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/projects");
  redirect("/projects?created=1");
}

export async function toggleProjectCheckin(formData: FormData) {
  const session = await requireUser();
  const projectId = Number(formData.get("projectId"));
  const checkinId = Number(formData.get("checkinId"));
  if (!Number.isSafeInteger(projectId) || !Number.isSafeInteger(checkinId)) redirect("/projects");

  const [project] = await db.select({ id: projects.id, status: projects.status, name: projects.name, totalPeriods: projects.totalPeriods })
    .from(projects).where(and(eq(projects.id, projectId), eq(projects.userId, session.user.id))).limit(1);
  if (!project || project.status === "cancelled") redirect("/projects");

  const [checkin] = await db.select({ id: projectCheckins.id, isDone: projectCheckins.isDone })
    .from(projectCheckins).where(and(eq(projectCheckins.id, checkinId), eq(projectCheckins.projectId, project.id))).limit(1);
  if (!checkin) redirect("/projects");

  const isDone = !checkin.isDone;
  await db.update(projectCheckins).set({ isDone, checkedAt: isDone ? new Date() : null, updatedAt: new Date() })
    .where(eq(projectCheckins.id, checkin.id));
  const remaining = await db.select({ id: projectCheckins.id }).from(projectCheckins)
    .where(and(eq(projectCheckins.projectId, project.id), eq(projectCheckins.isDone, false))).limit(1);
  await db.update(projects).set({ status: remaining.length ? "active" : "completed", updatedAt: new Date() })
    .where(eq(projects.id, project.id));

  if (isDone) {
    const doneRows = await db.select({ id: projectCheckins.id }).from(projectCheckins)
      .where(and(eq(projectCheckins.projectId, project.id), eq(projectCheckins.isDone, true)));
    const doneCount = doneRows.length;
    const total = Math.max(1, project.totalPeriods);
    const link = `/dashboard/projects/${project.id}`;
    const jobs: Promise<unknown>[] = [];
    if (doneCount * 2 >= total && (doneCount - 1) * 2 < total) {
      jobs.push(createNotification({
        userId: session.user.id, type: "objectif", title: "Objectif à moitié atteint",
        message: `Tu as atteint 50 % de ton objectif « ${project.name} ». Continue comme ça !`, link,
      }));
    }
    if (remaining.length === 0) {
      jobs.push(createNotification({
        userId: session.user.id, type: "objectif", title: "Objectif terminé",
        message: `Félicitations, tu as atteint ton objectif « ${project.name} » !`, link,
      }));
    }
    await Promise.all(jobs.map((p) => p.catch(() => {})));
  }

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath(`/projects/${project.id}`);
  redirect("/projects?saved=1");
}

export async function deleteProject(formData: FormData) {
  const session = await requireUser();
  const projectId = Number(formData.get("projectId"));
  if (!Number.isSafeInteger(projectId)) redirect("/projects");
  await db.delete(projects).where(and(eq(projects.id, projectId), eq(projects.userId, session.user.id)));
  revalidatePath("/");
  revalidatePath("/projects");
  redirect("/projects?deleted=1");
}

export async function updateProfile(formData: FormData) {
  const session = await requireUser();
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  if (!firstName || !lastName || firstName.length > 100 || lastName.length > 100 || !/^[a-zA-Z0-9_.]{3,50}$/.test(username)) redirect("/profile?error=invalid");

  const duplicate = await db.select({ id: user.id }).from(user)
    .where(and(sql`lower(${user.username}) = lower(${username})`, sql`${user.id} <> ${session.user.id}`)).limit(1);
  if (duplicate.length) redirect("/profile?error=username");
  await db.update(user).set({ firstName, lastName, username, name: `${firstName} ${lastName}`, updatedAt: new Date() })
    .where(eq(user.id, session.user.id));
  revalidatePath("/");
  revalidatePath("/profile");
  redirect("/profile?saved=1");
}

export async function savePreferences(formData: FormData) {
  const session = await requireUser();
  const theme = String(formData.get("theme") ?? "system");
  const notificationsEnabled = formData.get("notificationsEnabled") === "on";
  if (!["light", "dark", "system"].includes(theme)) redirect("/profile?error=invalid");

  await db.insert(userSettings).values({ userId: session.user.id, theme: theme as "light" | "dark" | "system", notificationsEnabled })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { theme: theme as "light" | "dark" | "system", notificationsEnabled, updatedAt: new Date() },
    });
  revalidatePath("/profile");
  redirect("/profile?saved=1");
}
