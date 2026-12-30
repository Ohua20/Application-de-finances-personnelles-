import type { BudgetItem, Slice } from "@/types/budget";
import { formatAmount } from "@/lib/home-utils";
import { budgetCategoryLabel } from "@/lib/category-label";
export { budgetCategoryLabel } from "@/lib/category-label";

export const FIRST_AVAILABLE_YEAR = 2023;

export const ICON_CHOICES = [
  "medkit-outline", "school-outline", "car-outline", "restaurant-outline",
  "home-outline", "receipt-outline", "game-controller-outline", "person-outline",
  "gift-outline", "paw-outline", "cart-outline", "fitness-outline",
  "book-outline", "airplane-outline", "trending-up-outline", "pricetag-outline",
];

const iconFromName = (name: string) => {
  const key = name.toLowerCase();
  if (key.includes("transport")) return "car-outline";
  if (key.includes("nourriture") || key.includes("aliment")) return "restaurant-outline";
  if (key.includes("loyer")) return "home-outline";
  if (key.includes("facture")) return "receipt-outline";
  if (key.includes("loisir")) return "game-controller-outline";
  if (key.includes("personnel")) return "person-outline";
  if (key.includes("santé") || key.includes("sante")) return "medkit-outline";
  if (key.includes("éduc") || key.includes("educ")) return "school-outline";
  return "pricetag-outline";
};

export const resolveIconKey = (cat?: { name?: string; icon?: string | null } | null) =>
  cat?.icon && ICON_CHOICES.includes(cat.icon) ? cat.icon : iconFromName(cat?.name ?? "");

export const getCategoryTip = (name: string) => {
  const key = name.toLowerCase();
  if (key.includes("loyer")) return "Vise max. 30% de ton salaire";
  if (key.includes("transport")) return "Compare avec le covoiturage";
  if (key.includes("nourriture") || key.includes("aliment")) return "Prévois large, ça varie souvent";
  if (key.includes("facture")) return "Groupe l'eau, l'électricité, le net";
  if (key.includes("loisir")) return "Fixe-toi un plafond mensuel";
  if (key.includes("personnel")) return "Petites dépenses = grands totaux";
  if (key.includes("santé") || key.includes("sante")) return "Garde une marge de sécurité";
  if (key.includes("éduc") || key.includes("educ")) return "Pense aux frais annexes aussi";
  return "Sois réaliste, pas optimiste";
};

export type Advice = { type: "danger" | "warning" | "success"; text: string };

export const generateAdvice = (
  salary: number,
  savings: number,
  items: { name: string; amount: number }[]
): Advice[] => {
  if (salary <= 0) return [{ type: "warning", text: "Renseigne ton salaire pour obtenir des conseils." }];
  const advice: Advice[] = [];
  if (savings < 0) {
    advice.push({ type: "danger", text: `Tu es en déficit de ${formatAmount(Math.abs(savings))} FCFA ce mois-ci. Réduis certaines dépenses.` });
  } else if (savings === 0) {
    advice.push({ type: "warning", text: "Tu dépenses tout ton salaire : aucune marge pour les imprévus." });
  } else {
    const rate = (savings / salary) * 100;
    if (rate < 10) advice.push({ type: "warning", text: `Taux d'épargne faible (${rate.toFixed(0)}%). Vise 10 à 20%.` });
    else if (rate >= 20) advice.push({ type: "success", text: `Bravo, ${rate.toFixed(0)}% d'épargne ce mois-ci !` });
  }
  items.forEach((item) => {
    const ratio = (item.amount / salary) * 100;
    if (ratio >= 35) advice.push({ type: "warning", text: `"${item.name}" pèse ${ratio.toFixed(0)}% de ton salaire.` });
  });
  if (advice.length === 0) advice.push({ type: "success", text: "Budget équilibré, continue comme ça !" });
  return advice;
};

// ───────── Page « Détail d'un budget » ─────────
const DETAIL_COLORS = ["#2F6BFF", "#F5B82E", "#9B5CF6", "#2997FF", "#FF7A45", "#E84C8A", "#14B8A6"];
const OTHER_COLOR = "#7A8CA3";
const MAX_CATEGORIES = 6;

// Pourcentages entiers dont la somme fait EXACTEMENT 100
export const toPercents = (values: number[]): number[] => {
  const total = values.reduce((s, v) => s + v, 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  const remaining = 100 - floors.reduce((s, v) => s + v, 0);
  const order = raw.map((r, i) => ({ i, rem: r - floors[i] })).sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < remaining; k++) floors[order[k % order.length].i] += 1;
  return floors;
};

export const buildDetailSlices = (items: BudgetItem[], savings: number, savingsColor: string): Slice[] => {
  const rows = items
    .map((it) => ({ name: it.category?.name ?? "Autre", amount: parseFloat(it.amount) || 0 }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const grouped = rows.length > MAX_CATEGORIES;
  let shown = rows;
  if (grouped) {
    const rest = rows.slice(MAX_CATEGORIES - 1).reduce((s, r) => s + r.amount, 0);
    shown = [...rows.slice(0, MAX_CATEGORIES - 1), { name: "Autres", amount: rest }];
  }
  const base = shown.map((r, i) => ({
    name: budgetCategoryLabel(r.name),
    amount: r.amount,
    color: grouped && i === shown.length - 1 ? OTHER_COLOR : DETAIL_COLORS[i % DETAIL_COLORS.length],
  }));
  if (savings > 0) base.push({ name: "Épargne", amount: savings, color: savingsColor });

  const total = base.reduce((s, r) => s + r.amount, 0);
  if (total <= 0) return [];
  const pcts = toPercents(base.map((r) => r.amount));
  return base.map((r, i) => ({ ...r, fraction: r.amount / total, pct: pcts[i] }));
};

// Part de la dépense qu'on propose de réduire (loyer, santé, éducation : jamais proposés)
const REDUCTION_RULES = [
  { match: ["loisir", "fête", "fete", "sortie"], rate: 0.2 },
  { match: ["personnel"], rate: 0.15 },
  { match: ["nourriture", "aliment"], rate: 0.1 },
  { match: ["transport"], rate: 0.1 },
  { match: ["facture"], rate: 0.1 },
];
const ESSENTIAL = ["loyer", "santé", "sante", "éduc", "educ"];
const roundCut = (n: number) => Math.max(500, Math.round(n / 500) * 500);

export type Suggestion = { name: string; icon: string; amount: number; cut: number; cutPct: number };

export const buildSuggestions = (items: BudgetItem[]): Suggestion[] => {
  const list: Suggestion[] = [];
  items.forEach((it) => {
    const name = it.category?.name ?? "";
    const key = name.toLowerCase();
    const amount = parseFloat(it.amount) || 0;
    if (!name || amount <= 0 || ESSENTIAL.some((e) => key.includes(e))) return;
    const rule = REDUCTION_RULES.find((r) => r.match.some((m) => key.includes(m)));
    const cut = roundCut(amount * (rule?.rate ?? 0.1));
    if (cut >= amount) return;
    list.push({ name: budgetCategoryLabel(name), icon: resolveIconKey(it.category), amount, cut, cutPct: Math.round((cut / amount) * 100) });
  });
  return list.sort((a, b) => b.cut - a.cut).slice(0, 3);
};
