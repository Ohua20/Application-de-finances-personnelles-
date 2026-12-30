import { z } from "zod";
import { budgetCategoryLabel } from "@/lib/category-label";

type BudgetInput = {
  month: number;
  year: number;
  salary: number;
  expenses: number;
  savings: number;
  categories: { name: string; amount: number; shareOfIncome: number }[];
};

export type BudgetAdviceReport = {
  title: string;
  summary: string;
  diagnosis: string;
  strengths: { title: string; detail: string }[];
  attentionPoints: { title: string; detail: string }[];
  actionPlan: {
    title: string;
    detail: string;
    targetAmount: number;
    timeframe: string;
  }[];
  method: { title: string; explanation: string; steps: string[] };
};

export class AiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter: string | null,
  ) {
    super(`AI request failed (${status}: ${code})`);
    this.name = "AiRequestError";
  }
}

const responseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    diagnosis: { type: "string" },
    strengths: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { title: { type: "string" }, detail: { type: "string" } },
        required: ["title", "detail"],
      },
    },
    attentionPoints: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { title: { type: "string" }, detail: { type: "string" } },
        required: ["title", "detail"],
      },
    },
    actionPlan: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          detail: { type: "string" },
          targetAmount: { type: "number" },
          timeframe: { type: "string" },
        },
        required: ["title", "detail", "targetAmount", "timeframe"],
      },
    },
    method: {
      type: "object",
      additionalProperties: false,
      properties: {
        title: { type: "string" },
        explanation: { type: "string" },
        steps: { type: "array", items: { type: "string" } },
      },
      required: ["title", "explanation", "steps"],
    },
  },
  required: ["title", "summary", "diagnosis", "strengths", "attentionPoints", "actionPlan", "method"],
} as const;

// Gemini n'accepte pas `additionalProperties` dans son responseSchema
function toGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "additionalProperties") continue;
      out[key] = toGeminiSchema(value);
    }
    return out;
  }
  return node;
}
const geminiSchema = toGeminiSchema(responseSchema);

const INSTRUCTIONS = [
  "Tu es AniBudget, un coach pédagogique de budget personnel. Réponds en français simple, chaleureux, précis et sans jugement, en tutoyant la personne.",
  "Analyse uniquement les chiffres fournis. Ce sont des dépenses prévues pour un mois, pas un historique de transactions. N'invente ni dettes, ni objectifs, ni personnes à charge, ni dépenses récurrentes.",
  "Explique les constats avec les montants et proportions fournis, puis propose des actions réalisables pour ce mois. Les cibles doivent être prudentes, positives ou nulles, et ne jamais dépasser les dépenses de la catégorie concernée ni le revenu.",
  "Si le budget est déficitaire, commence par sécuriser les dépenses essentielles et réduire le déficit; ne recommande pas d'épargne impossible. Si le budget est positif, propose une petite réserve d'urgence et un rythme soutenable sans imposer une règle universelle.",
  "La méthode doit expliquer concrètement comment planifier le revenu, prioriser les besoins, distinguer besoins/envies quand les données le permettent, prévoir une réserve, suivre les dépenses chaque semaine et ajuster le mois suivant.",
  "Ne donne aucun conseil d'investissement, de crédit, fiscal ou juridique. N'assure jamais un résultat. Si les informations ne permettent pas une conclusion, dis-le clairement.",
  "Retourne une synthèse utile, 1 à 3 points forts, 1 à 3 points de vigilance, exactement 3 actions concrètes et une courte méthode en 3 à 5 étapes.",
].join("\n");

const monthNames = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function buildUserPayload(input: BudgetInput) {
  return JSON.stringify({
    periode: `${monthNames[input.month - 1]} ${input.year}`,
    devise: "FCFA",
    revenuMensuel: input.salary,
    depensesPrevues: input.expenses,
    resteOuDeficit: input.savings,
    tauxDepensesDuRevenu: Math.round((input.expenses / input.salary) * 1000) / 10,
    tauxEpargneOuDeficit: Math.round((input.savings / input.salary) * 1000) / 10,
    categories: input.categories.map((category) => ({
      nom: budgetCategoryLabel(category.name),
      montant: category.amount,
      partDuRevenuEnPourcent: Math.round(category.shareOfIncome * 10) / 10,
    })),
  });
}

const reportText = z.string().min(1).max(3000);
const reportPoint = z.object({ title: reportText, detail: reportText });
const reportSchema = z.object({
  title: reportText, summary: reportText, diagnosis: reportText,
  strengths: z.array(reportPoint).min(1).max(3),
  attentionPoints: z.array(reportPoint).min(1).max(3),
  actionPlan: z.array(reportPoint.extend({ targetAmount: z.number().finite().nonnegative(), timeframe: reportText })).length(3),
  method: z.object({ title: reportText, explanation: reportText, steps: z.array(reportText).min(3).max(5) }),
});
function parseReport(text: string, input: BudgetInput): BudgetAdviceReport {
  const parsed = reportSchema.safeParse(JSON.parse(text));
  if (!parsed.success || parsed.data.actionPlan.some((action) => action.targetAmount > input.salary)) {
    throw new Error("AI_INVALID_REPORT");
  }
  return parsed.data;
}

// ───────── Google Gemini (prioritaire si GEMINI_API_KEY est définie) ─────────
async function generateWithGemini(input: BudgetInput): Promise<BudgetAdviceReport> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("AI_API_KEY_MISSING");
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
    contents: [{ role: "user", parts: [{ text: buildUserPayload(input) }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: geminiSchema,
      maxOutputTokens: 2200,
    },
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  // Le free tier Gemini répond parfois 503/429 sous charge : on réessaie avec backoff
  let response: Response | null = null;
  let lastError: AiRequestError | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)));
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(45_000),
      body,
    });
    if (res.ok || (res.status !== 503 && res.status !== 429)) {
      response = res;
      break;
    }
    const payload = await res.json().catch(() => null) as { error?: { status?: string; message?: string } } | null;
    lastError = new AiRequestError(
      res.status,
      payload?.error?.status ?? payload?.error?.message?.slice(0, 60) ?? "unknown_error",
      res.headers.get("retry-after"),
    );
  }
  if (!response) throw lastError ?? new AiRequestError(503, "unavailable", null);

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { status?: string; message?: string } } | null;
    const code = payload?.error?.status ?? payload?.error?.message?.slice(0, 60) ?? "unknown_error";
    throw new AiRequestError(response.status, code, response.headers.get("retry-after"));
  }

  const payload = await response.json();
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p: { thought?: boolean }) => p.thought !== true)
    .map((p: { text?: string }) => p.text ?? "")
    .join("");
  if (typeof text !== "string" || !text) throw new Error("AI_EMPTY_RESPONSE");
  return parseReport(text, input);
}

// ───────── OpenAI (fallback) ─────────
async function generateWithOpenAI(input: BudgetInput): Promise<BudgetAdviceReport> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("AI_API_KEY_MISSING");

  const model = process.env.OPENAI_MODEL || "gpt-6-luna";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model,
      store: false,
      max_output_tokens: 2200,
      instructions: INSTRUCTIONS,
      input: buildUserPayload(input),
      text: {
        format: {
          type: "json_schema",
          name: "anibudget_advice",
          strict: true,
          schema: responseSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string; type?: string } } | null;
    throw new AiRequestError(
      response.status,
      payload?.error?.code ?? payload?.error?.type ?? "unknown_error",
      response.headers.get("retry-after"),
    );
  }

  const payload = await response.json();
  const text = payload.output
    ?.flatMap((item: { content?: { type: string; text?: string }[] }) => item.content ?? [])
    .find((content: { type: string }) => content.type === "output_text")?.text;
  if (typeof text !== "string") throw new Error("AI_EMPTY_RESPONSE");
  return parseReport(text, input);
}

// Gemini si GEMINI_API_KEY est définie, sinon OpenAI
export async function generateBudgetAdvice(input: BudgetInput): Promise<BudgetAdviceReport> {
  if (process.env.GEMINI_API_KEY) return generateWithGemini(input);
  return generateWithOpenAI(input);
}
