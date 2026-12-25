import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems } from "@/db/schema";
import { apiUser, badRequest, budgetDetail, unauthorized } from "@/lib/api-server";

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
  if (!Number.isFinite(salary) || salary <= 0) return badRequest("Le salaire mensuel est obligatoire.");

  const rawItems = Array.isArray(body.items) ? body.items : null;
  const items: { category_id: number; amount: number }[] = [];
  if (rawItems) {
    for (const it of rawItems) {
      const categoryId = Number(it?.category_id);
      const amount = Number(it?.amount);
      if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return badRequest("Catégorie invalide.");
      if (!Number.isFinite(amount) || amount < 0 || amount > 9999999999) return badRequest("Montant invalide.");
      if (amount > 0) items.push({ category_id: categoryId, amount });
    }
  }
  if (items.length === 0) return badRequest("Renseigne au moins une dépense.");

  await db
    .update(budgets)
    .set({ monthlySalary: salary, status: "active", updatedAt: new Date() })
    .where(eq(budgets.id, budgetId));

  await db.delete(budgetItems).where(eq(budgetItems.budgetId, budgetId));
  await db.insert(budgetItems).values(
    items.map((i) => ({ budgetId, categoryId: i.category_id, amount: i.amount })),
  );

  const detail = await budgetDetail(budgetId, user.id);
  return Response.json(detail ?? { ok: true });
}
