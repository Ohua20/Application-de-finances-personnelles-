import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems, expenseCategories, projectCheckins, projects } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";

// ───────── Auth ─────────
export async function apiUser() {
  const session = await getCurrentSession();
  return session?.user ?? null;
}

export const unauthorized = () =>
  Response.json({ message: "Connexion requise." }, { status: 401 });

export const badRequest = (message: string) =>
  Response.json({ message }, { status: 400 });

// ───────── Dates (mêmes règles que le mobile) ─────────
export function toDate(value: Date) {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayDate() {
  const v = new Date();
  v.setHours(0, 0, 0, 0);
  return v;
}

export function addMonthsClamped(value: Date, months: number) {
  const day = value.getDate();
  const result = new Date(value.getFullYear(), value.getMonth() + months, 1);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
}

export function monthsBetween(start: Date, end: Date) {
  let months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (end.getDate() < start.getDate()) months -= 1;
  return Math.max(1, months);
}

// ───────── Projets : sérialisation snake_case + stats ─────────
export type CheckinRow = typeof projectCheckins.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;

export function serializeCheckin(c: CheckinRow) {
  return {
    id: c.id,
    period_index: c.periodIndex,
    period_label: c.periodLabel,
    due_date: c.dueDate,
    is_done: c.isDone,
    checked_at: c.checkedAt ? c.checkedAt.toISOString() : null,
  };
}

export function projectAmountPerPeriod(p: ProjectRow) {
  return Math.ceil(Number(p.targetAmount) / Math.max(1, p.totalPeriods));
}

export function projectMonthlyEquivalent(p: ProjectRow) {
  const per = projectAmountPerPeriod(p);
  if (p.periodType === "weekly") return Math.round((per * 52) / 12);
  if (p.periodType === "yearly") return Math.round(per / 12);
  return per;
}

export function serializeProject(p: ProjectRow, checkins?: CheckinRow[]) {
  const list = checkins ?? [];
  const doneCount = list.filter((c) => c.isDone).length;
  const checkinsCount = list.length || p.totalPeriods;
  const per = projectAmountPerPeriod(p);
  const target = Number(p.targetAmount);
  const saved = doneCount * per;
  const today = toDate(todayDate());
  const overdue = list.filter((c) => !c.isDone && !!c.dueDate && c.dueDate < today).length;
  const status =
    p.status === "cancelled" ? "cancelled"
    : checkinsCount > 0 && doneCount >= checkinsCount ? "completed"
    : "active";

  return {
    id: p.id,
    name: p.name,
    target_amount: target,
    target_date: p.targetDate,
    duration_months: p.durationMonths,
    period_type: p.periodType,
    total_periods: p.totalPeriods,
    status,
    created_at: p.createdAt ? p.createdAt.toISOString() : null,
    amount_per_period: per,
    monthly_equivalent: projectMonthlyEquivalent(p),
    progress_percent: target > 0 ? Math.min(100, (saved / target) * 100) : 0,
    saved_amount: saved,
    remaining_amount: Math.max(0, target - saved),
    done_count: doneCount,
    checkins_count: checkinsCount,
    overdue_count: overdue,
    ...(checkins ? { checkins: list.map(serializeCheckin) } : {}),
  };
}

// Charge les checkins de plusieurs projets en une requête
export async function checkinsFor(projectIds: number[]) {
  if (!projectIds.length) return new Map<number, CheckinRow[]>();
  const rows = await db
    .select()
    .from(projectCheckins)
    .where(inArray(projectCheckins.projectId, projectIds));
  const map = new Map<number, CheckinRow[]>();
  for (const r of rows) {
    const arr = map.get(r.projectId) ?? [];
    arr.push(r);
    map.set(r.projectId, arr);
  }
  for (const arr of map.values()) arr.sort((a, b) => a.periodIndex - b.periodIndex);
  return map;
}

// ───────── Budgets : détail avec items + totaux ─────────
export async function budgetDetail(budgetId: number, userId: string) {
  const [budget] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.id, budgetId), eq(budgets.userId, userId)))
    .limit(1);
  if (!budget) return null;

  const rows = await db
    .select({ item: budgetItems, category: expenseCategories })
    .from(budgetItems)
    .innerJoin(expenseCategories, eq(budgetItems.categoryId, expenseCategories.id))
    .where(and(eq(budgetItems.budgetId, budget.id),
      or(isNull(expenseCategories.userId), eq(expenseCategories.userId, userId))));

  const items = rows.map(({ item, category }) => ({
    id: item.id,
    amount: item.amount,
    category: { id: category.id, name: category.name, icon: category.icon },
  }));
  const totalExpenses = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const salary = Number(budget.monthlySalary) || 0;

  return {
    budget: {
      id: budget.id,
      month: budget.month,
      year: budget.year,
      monthly_salary: budget.monthlySalary,
      items,
    },
    total_expenses: totalExpenses,
    savings: salary - totalExpenses,
  };
}

export async function projectWithCheckins(projectId: number, userId: string) {
  const [p] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!p) return null;
  const checkins = await db
    .select()
    .from(projectCheckins)
    .where(eq(projectCheckins.projectId, p.id));
  checkins.sort((a, b) => a.periodIndex - b.periodIndex);
  return serializeProject(p, checkins);
}
