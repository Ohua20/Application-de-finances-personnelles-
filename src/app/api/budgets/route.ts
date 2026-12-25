import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems } from "@/db/schema";
import { apiUser, badRequest, budgetDetail, unauthorized } from "@/lib/api-server";
import { createNotification } from "@/lib/notifications";

const serializeBudget = (b: typeof budgets.$inferSelect) => ({
  id: b.id,
  month: b.month,
  year: b.year,
  monthly_salary: b.monthlySalary,
});

export async function GET() {
  const user = await apiUser();
  if (!user) return unauthorized();

  const rows = await db
    .select()
    .from(budgets)
    .where(eq(budgets.userId, user.id));

  return Response.json({ budgets: rows.map(serializeBudget) });
}

type ItemInput = { category_id?: number; amount?: number };

function parseItems(raw: unknown): { category_id: number; amount: number }[] | null {
  if (!Array.isArray(raw)) return null;
  const items: { category_id: number; amount: number }[] = [];
  for (const it of raw as ItemInput[]) {
    const categoryId = Number(it?.category_id);
    const amount = Number(it?.amount);
    if (!Number.isSafeInteger(categoryId) || categoryId <= 0) return null;
    if (!Number.isFinite(amount) || amount < 0 || amount > 9999999999) return null;
    if (amount > 0) items.push({ category_id: categoryId, amount });
  }
  return items;
}

export async function POST(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const month = Number(body.month);
  const year = Number(body.year);
  const salary = Number(body.monthly_salary);
  const items = parseItems(body.items);

  if (!Number.isInteger(month) || month < 1 || month > 12) return badRequest("Mois invalide.");
  if (!Number.isInteger(year) || year < 2020 || year > 2100) return badRequest("Année invalide.");
  if (!Number.isFinite(salary) || salary <= 0) return badRequest("Le salaire mensuel est obligatoire.");
  if (!items || items.length === 0) return badRequest("Renseigne au moins une dépense.");

  const [budget] = await db
    .insert(budgets)
    .values({ userId: user.id, month, year, monthlySalary: salary, status: "active" })
    .onConflictDoUpdate({
      target: [budgets.userId, budgets.month, budgets.year],
      set: { monthlySalary: salary, status: "active", updatedAt: new Date() },
    })
    .returning({ id: budgets.id });

  await db.delete(budgetItems).where(eq(budgetItems.budgetId, budget.id));
  await db.insert(budgetItems).values(
    items.map((i) => ({ budgetId: budget.id, categoryId: i.category_id, amount: i.amount })),
  );

  // Alerte « dépenses = salaire » (once par mois budgété, dédoublonnée)
  const totalPlanned = items.reduce((sum, i) => sum + i.amount, 0);
  if (totalPlanned > 0 && Math.abs(totalPlanned - salary) < 0.005) {
    const monthName = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][month - 1];
    await createNotification({
      userId: user.id,
      type: "budget",
      title: "Dépenses égales au salaire",
      message: `Tes dépenses prévues égalent ton salaire pour ${monthName} ${year}. Il ne te restera rien à épargner ce mois-ci.`,
      link: "/dashboard/budget",
    }).catch(() => {});
  }

  const detail = await budgetDetail(budget.id, user.id);
  return Response.json(detail ?? { ok: true });
}
