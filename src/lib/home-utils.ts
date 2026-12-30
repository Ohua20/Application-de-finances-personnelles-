import type { BudgetItem, Slice } from "@/types/budget";
import { budgetCategoryLabel } from "@/lib/category-label";

export const MONTH_NAMES = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

const SLICE_COLORS = [
  "#2F6BFF", "#1FBF8F", "#F5B82E", "#2997FF",
  "#9B5CF6", "#FF7A45", "#E84C8A", "#7A8CA3",
];
const MAX_SLICES = 6;

export const formatAmount = (n: number) =>
  Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
};

export const getAdvice = (salary: number, savings: number) => {
  if (salary <= 0) return "Renseignez votre salaire pour obtenir des conseils.";
  const rate = (savings / salary) * 100;
  if (savings < 0) return "Vous êtes en déficit ce mois-ci. Réduisez certaines dépenses.";
  if (rate < 10) return `Taux d'épargne faible (${rate.toFixed(0)}%). Visez 10 à 20%.`;
  if (rate >= 20) return `Excellent ! ${rate.toFixed(0)}% d'épargne ce mois-ci !`;
  return "Budget équilibré, continuez comme ça !";
};

export const buildSlices = (items: BudgetItem[]): Slice[] => {
  const rows = items
    .map((it) => ({ name: it.category?.name ?? "Autre", amount: parseFloat(it.amount) || 0 }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  if (total <= 0) return [];

  let shown = rows;
  if (rows.length > MAX_SLICES) {
    const head = rows.slice(0, MAX_SLICES - 1);
    const rest = rows.slice(MAX_SLICES - 1).reduce((sum, r) => sum + r.amount, 0);
    shown = [...head, { name: "Autres", amount: rest }];
  }

  return shown.map((r, i) => ({
    ...r,
    name: budgetCategoryLabel(r.name),
    color: SLICE_COLORS[i % SLICE_COLORS.length],
    fraction: r.amount / total,
    pct: Math.round((r.amount / total) * 100),
  }));
};
