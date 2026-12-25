import { tone } from "@/lib/home-styles";

export type PeriodType = "weekly" | "monthly" | "yearly";
export type ProjectStatus = "active" | "completed" | "cancelled";

export type Checkin = {
  id: number;
  period_index: number;
  period_label: string;
  due_date: string | null;
  is_done: boolean;
  checked_at: string | null;
};

export type Project = {
  id: number;
  name: string;
  target_amount: number;
  target_date: string | null;
  duration_months: number | null;
  period_type: PeriodType;
  total_periods: number;
  status: ProjectStatus;
  amount_per_period: number;
  monthly_equivalent: number;
  progress_percent: number;
  saved_amount: number;
  remaining_amount: number;
  done_count: number;
  checkins_count: number;
  overdue_count: number;
  created_at?: string | null;
  checkins?: Checkin[];
};

export const PERIOD_OPTIONS: { key: PeriodType; label: string }[] = [
  { key: "weekly", label: "Semaine" },
  { key: "monthly", label: "Mois" },
  { key: "yearly", label: "Année" },
];
export const PERIOD_PER: Record<PeriodType, string> = { weekly: "par semaine", monthly: "par mois", yearly: "par an" };
export const PERIOD_UNIT: Record<PeriodType, string> = { weekly: "semaine", monthly: "mois", yearly: "an" };

const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// Accepte « 2027-04-14 » ou « 2027-04-14T10:30:00+00:00 »
export const formatDate = (iso?: string | null): string => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
};

export const todayISO = (): string => {
  const n = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};

// Même calcul que le serveur (Project::countPeriods), pour l'aperçu avant création
export const countPeriodsPreview = (months: number, type: PeriodType): number => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  if (type === "weekly") return Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000 / 7));
  if (type === "yearly") return Math.max(1, Math.floor(months / 12));
  return Math.max(1, months);
};

export const monthlyEquivalent = (amountPerPeriod: number, type: PeriodType): number => {
  if (type === "weekly") return Math.round((amountPerPeriod * 52) / 12);
  if (type === "yearly") return Math.round(amountPerPeriod / 12);
  return amountPerPeriod;
};

// ───────── Faisabilité : montant mensuel demandé vs épargne disponible ─────────
export type Feasibility = "none" | "easy" | "tight" | "hard";

export const getFeasibility = (monthly: number, capacity: number | null): Feasibility => {
  if (capacity === null) return "none";
  if (capacity <= 0) return "hard";
  const ratio = monthly / capacity;
  if (ratio <= 0.7) return "easy";
  if (ratio <= 1) return "tight";
  return "hard";
};

export const FEASIBILITY_LABEL: Record<Feasibility, string> = {
  none: "En cours",
  easy: "Réaliste",
  tight: "Serré",
  hard: "Hors de portée",
};

export const feasibilityTone = (f: Feasibility) =>
  f === "easy" ? tone.ok : f === "tight" ? tone.warn : f === "hard" ? tone.danger : tone.info;

export const firstError = (data: any): string | null => {
  if (data?.errors) {
    const first = Object.values(data.errors)[0] as string[] | undefined;
    if (first?.[0]) return first[0];
  }
  return data?.message ?? null;
};