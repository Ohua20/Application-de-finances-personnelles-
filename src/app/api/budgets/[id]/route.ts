import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems } from "@/db/schema";
import { apiUser, badRequest, budgetDetail, unauthorized } from "@/lib/api-server";
import { allowedBudgetItems, MAX_MONEY, parseBudgetItems } from "@/lib/budget-validation";

async function findOwned(id: number, userId: string) {
  const [b] = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .limit(1);
  return b ?? null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const budgetId = Number(id);
  if (!Number.isSafeInteger(budgetId)) return badRequest("Budget invalide.");

  const detail = await budgetDetail(budgetId, user.id);
  if (!detail) return Response.json({ message: "Budget introuvable." }, { status: 404 });
  return Response.json(detail);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const budgetId = Number(id);
  if (!Number.isSafeInteger(budgetId)) return badRequest("Budget invalide.");

  const owned = await findOwned(budgetId, user.id);
  if (!owned) return Response.json({ message: "Budget introuvable." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const salary = Number(body.monthly_salary);
  if (!Number.isFinite(salary) || salary <= 0 || salary > MAX_MONEY) return badRequest("Salaire mensuel invalide.");
  const items = parseBudgetItems(body.items);
  if (!items || !items.length || !await allowedBudgetItems(items, user.id)) return badRequest("Dépenses ou catégories invalides.");
  await db.batch([
    db.update(budgets).set({ monthlySalary: salary, status: "active", updatedAt: new Date() })
      .where(and(eq(budgets.id, budgetId), eq(budgets.userId, user.id))),
    db.delete(budgetItems).where(eq(budgetItems.budgetId, budgetId)),
    db.insert(budgetItems).values(items.map((i) => ({ budgetId, categoryId: i.categoryId, amount: i.amount }))),
  ]);

  const detail = await budgetDetail(budgetId, user.id);
  return Response.json(detail ?? { ok: true });
}
