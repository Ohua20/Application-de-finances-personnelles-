import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { aiRecommendations, budgets } from "@/db/schema";
import { generateBudgetAdvice, AiRequestError, type BudgetAdviceReport } from "@/lib/ai-budget-advice";
import { apiUser, budgetDetail, badRequest, unauthorized } from "@/lib/api-server";
import { rateLimit } from "@/lib/security-rate-limit";

type StoredAdvice = { version: 1; budgetUpdatedAt: string; report: BudgetAdviceReport };

function readStoredAdvice(message: string): StoredAdvice | null {
  try {
    const value = JSON.parse(message) as StoredAdvice;
    return value?.version === 1 && typeof value.budgetUpdatedAt === "string" && value.report?.actionPlan
      ? value
      : null;
  } catch {
    return null;
  }
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const budgetId = Number(id);
  if (!Number.isSafeInteger(budgetId) || budgetId <= 0) return badRequest("Budget invalide.");

  const [budget] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.id, budgetId), eq(budgets.userId, user.id)))
    .limit(1);
  if (!budget) return Response.json({ message: "Budget introuvable." }, { status: 404 });

  const updatedAt = budget.updatedAt.toISOString();
  const existing = await db
    .select()
    .from(aiRecommendations)
    .where(and(
      eq(aiRecommendations.userId, user.id),
      eq(aiRecommendations.budgetId, budgetId),
      eq(aiRecommendations.type, "conseil"),
    ))
    .orderBy(desc(aiRecommendations.createdAt))
    .limit(1);

  const latest = existing[0];
  const cached = latest ? readStoredAdvice(latest.message) : null;
  if (cached?.budgetUpdatedAt === updatedAt) {
    return Response.json({ report: cached.report, generatedAt: latest.updatedAt.toISOString(), cached: true });
  }

  const detail = await budgetDetail(budgetId, user.id);
  if (!detail) return Response.json({ message: "Budget introuvable." }, { status: 404 });
  if (detail.budget.items.length > 100) return badRequest("Ce budget contient trop de catégories pour les conseils IA.");
  const limited = await rateLimit(_request, "ai-budget-advice", user.id, 5, 3600);
  if (limited) return limited;

  try {
    const salary = Number(detail.budget.monthly_salary);
    const expenses = detail.total_expenses;
    const report = await generateBudgetAdvice({
      month: budget.month,
      year: budget.year,
      salary,
      expenses,
      savings: salary - expenses,
      categories: detail.budget.items.map((item) => ({
        name: item.category.name,
        amount: Number(item.amount),
        shareOfIncome: salary > 0 ? (Number(item.amount) / salary) * 100 : 0,
      })),
    });

    const message = JSON.stringify({ version: 1, budgetUpdatedAt: updatedAt, report } satisfies StoredAdvice);
    const now = new Date();
    if (latest) {
      await db.update(aiRecommendations)
        .set({ title: report.title, message, isRead: false, updatedAt: now })
        .where(eq(aiRecommendations.id, latest.id));
      await db.delete(aiRecommendations).where(and(
        eq(aiRecommendations.userId, user.id),
        eq(aiRecommendations.budgetId, budgetId),
        eq(aiRecommendations.type, "conseil"),
        ne(aiRecommendations.id, latest.id),
      ));
    } else {
      await db.insert(aiRecommendations).values({
        userId: user.id,
        budgetId,
        type: "conseil",
        title: report.title,
        message,
      });
    }

    return Response.json({ report, generatedAt: now.toISOString(), cached: false });
  } catch (error) {
    if (error instanceof Error && error.message === "AI_API_KEY_MISSING") {
      return Response.json({ message: "L’IA n’est pas configurée. Ajoute GEMINI_API_KEY (ou OPENAI_API_KEY) dans ton fichier .env puis redémarre l’application." }, { status: 503 });
    }
    if (error instanceof AiRequestError && error.status === 429) {
      const billingCodes = new Set([
        "insufficient_quota",
        "credit_balance_exhausted",
        "organization_usage_limit_exceeded",
        "organization_spend_limit_exceeded",
        "project_spend_limit_exceeded",
      ]);
      const billingLimit = billingCodes.has(error.code);
      const headers = new Headers();
      if (!billingLimit && error.retryAfter) headers.set("Retry-After", error.retryAfter);
      return Response.json({
        message: billingLimit
          ? "Le compte API OpenAI a atteint sa limite de crédits ou de dépenses. Vérifie le solde et les limites de ton projet API."
          : "OpenAI limite temporairement les requêtes. Attends un peu avant de réessayer.",
        errorCode: error.code,
      }, { status: 429, headers });
    }
    if (error instanceof AiRequestError) {
      console.error("Échec IA", error.status, error.code);
    } else {
      console.error("Échec de génération des conseils IA", error instanceof Error ? error.message : "Erreur inconnue");
    }
    return Response.json({ message: "Les conseils IA sont momentanément indisponibles. Réessaie dans quelques instants." }, { status: 502 });
  }
}
