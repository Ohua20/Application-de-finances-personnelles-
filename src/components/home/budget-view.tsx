import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, PiggyBank, ThumbsUp, Wallet } from "lucide-react";
import type { BudgetDetail } from "@/types/budget";
import { buildSlices, formatAmount, getAdvice, MONTH_NAMES } from "@/lib/home-utils";
import { btn, tone, ui } from "@/lib/home-styles";
import { DonutChart } from "./donut-chart";

export function BudgetView({ budget }: { budget: BudgetDetail }) {
  const salary = parseFloat(budget.monthly_salary) || 0;
  const expenses = budget.total_expenses ?? 0;
  const savings = typeof budget.savings === "number" ? budget.savings : salary - expenses;
  const t = savings < 0 ? tone.danger : savings === 0 ? tone.warn : tone.ok;
  const slices = buildSlices(budget.items);
  const spentPct = salary > 0 ? Math.round((expenses / salary) * 100) : 0;
  const advice = getAdvice(salary, savings);
  const AdviceIcon = savings < 0 ? AlertCircle : savings === 0 ? AlertTriangle : savings / salary >= 0.2 ? ThumbsUp : CheckCircle2;
  const monthLabel = `${MONTH_NAMES[budget.month - 1]} ${budget.year}`;

  return (
    <>
      {/* Salaire + résultat du mois */}
      <section className={`mb-3.5 rounded-[28px] p-[18px] ${ui.salaryGradient} ${ui.shadow}`}>
        <div className="flex items-center">
          <span className="mr-3.5 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
            <Wallet size={28} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="text-sm font-semibold text-white/90">Salaire · {monthLabel}</span>
            <p className="truncate text-[28px] font-extrabold text-white">{formatAmount(salary)} <span className="text-base">FCFA</span></p>
          </div>
          <span className={`shrink-0 rounded-xl px-2.5 py-1 text-[11.5px] font-extrabold ${t.onSolid} ${t.solid}`}>
            {savings < 0 ? "Déficit" : savings === 0 ? "Équilibré" : "Épargne"}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-[18px] bg-white/[0.16] p-3">
            <p className="mb-1 text-xs font-semibold text-white/85">Dépenses prévues</p>
            <p className="truncate text-lg font-extrabold text-white">{formatAmount(expenses)} <span className="text-xs">FCFA</span></p>
          </div>
          <div className="rounded-[18px] bg-white/[0.16] p-3">
            <p className="mb-1 text-xs font-semibold text-white/85">{savings < 0 ? "Déficit" : "Épargne potentielle"}</p>
            <p className="truncate text-lg font-extrabold text-white">{formatAmount(Math.abs(savings))} <span className="text-xs">FCFA</span></p>
          </div>
        </div>
      </section>

      {/* Répartition des dépenses */}
      {slices.length > 0 && (
        <section className={`mb-3.5 rounded-[28px] p-[18px] ${ui.cardSolid} ${ui.shadow}`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={`text-[17px] font-extrabold ${ui.text}`}>Tes dépenses</h2>
            <span className={`text-xs font-bold ${ui.body}`}>{spentPct}% du salaire</span>
          </div>
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <DonutChart slices={slices} size={150} stroke={22}>
              <div className="flex flex-col items-center">
                <span className={`text-[11px] font-bold ${ui.body}`}>Dépensé</span>
                <span className={`max-w-[84px] truncate text-lg font-extrabold ${ui.text}`}>{formatAmount(expenses)}</span>
              </div>
            </DonutChart>
            <ul className="w-full flex-1">
              {slices.slice(0, 4).map((s, i) => (
                <li key={`${s.name}-${i}`} className={`flex items-center py-1.5 ${i > 0 ? `border-t ${ui.border}` : ""}`}>
                  <span className="mr-2.5 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className={`flex-1 truncate text-[13px] font-bold ${ui.text}`}>{s.name}</span>
                  <span className={`text-[12.5px] font-extrabold ${ui.text}`}>{s.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Conseil */}
      <div className={`mb-3.5 flex items-start gap-2.5 rounded-[20px] border p-3.5 ${t.soft} ${t.border}`}>
        <AdviceIcon size={22} className={`mt-0.5 shrink-0 ${t.text}`} />
        <p className={`flex-1 text-[13.5px] font-bold leading-[19px] ${ui.text}`}>{advice}</p>
      </div>

      <Link href="/dashboard/budget" className={`${btn.base} ${btn.primary}`}>
        Voir mon budget <ArrowRight size={20} />
      </Link>
    </>
  );
}
