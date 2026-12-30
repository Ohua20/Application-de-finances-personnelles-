import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { expenseCategories } from "@/db/schema";

export const MAX_MONEY = 9999999999.99;
export function parseBudgetItems(raw: unknown): { categoryId: number; amount: number }[] | null {
  if (!Array.isArray(raw) || raw.length > 100) return null;
  const seen = new Set<number>();
  const items: { categoryId: number; amount: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const categoryId = Number(item.category_id);
    const amount = Number(item.amount);
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0 || seen.has(categoryId) ||
        !Number.isFinite(amount) || amount < 0 || amount > MAX_MONEY) return null;
    seen.add(categoryId);
    if (amount > 0) items.push({ categoryId, amount });
  }
  return items;
}

export async function allowedBudgetItems(items: { categoryId: number }[], userId: string) {
  const rows = await db.select({ id: expenseCategories.id }).from(expenseCategories).where(and(
    inArray(expenseCategories.id, items.map((item) => item.categoryId)),
    eq(expenseCategories.isActive, true),
    or(isNull(expenseCategories.userId), eq(expenseCategories.userId, userId)),
  ));
  return rows.length === items.length;
}
