import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { expenseCategories } from "@/db/schema";
import { apiUser, badRequest, unauthorized } from "@/lib/api-server";
import { budgetCategoryLabel } from "@/lib/category-label";

const serialize = (c: typeof expenseCategories.$inferSelect) => ({
  id: c.id,
  name: c.name,
  icon: c.icon,
});

export async function GET() {
  const user = await apiUser();
  if (!user) return unauthorized();

  const rows = await db
    .select()
    .from(expenseCategories)
    .where(and(
      eq(expenseCategories.isActive, true),
      or(isNull(expenseCategories.userId), eq(expenseCategories.userId, user.id)),
    ));

  return Response.json({ categories: rows.map(serialize) });
}

export async function POST(req: Request) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const icon = String(body.icon ?? "").trim() || null;
  if (!name || name.length > 100) return badRequest("Le nom de la catégorie est requis.");
  if (icon && icon.length > 100) return badRequest("Icône invalide.");

  const [created] = await db
    .insert(expenseCategories)
    .values({ userId: user.id, name: budgetCategoryLabel(name), icon, isActive: true })
    .returning();

  return Response.json({ category: serialize(created) });
}
