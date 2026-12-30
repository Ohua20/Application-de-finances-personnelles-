import { CheckCircle2, PiggyBank, Pencil, Trash2, Wallet } from "lucide-react";
import type { BudgetDetail } from "@/types/budget";
import { formatAmount } from "@/lib/home-utils";
import { budgetCategoryLabel, resolveIconKey } from "@/lib/budget-utils";
import { btn, tone, ui } from "@/lib/home-styles";
import { CategoryIcon } from "@/components/ui/category-icon";
import { HistoryLink } from "./history-link";

const SectionTitle = ({ title, sub }: { title: string; sub: string }) => (
  <div className="mb-3 mt-1.5">
    <h2 className={`text-lg font-extrabold tracking-tight ${ui.heading}`}>{title}</h2>
    <p className={`text-[13px] ${ui.muted}`}>{sub}</p>
  </div>
);

export function BudgetView({ budget, monthLabel, onEdit }: { budget: BudgetDetail; monthLabel: string; onEdit: () => void }) {
  const salary = parseFloat(budget.monthly_salary) || 0;
  const t = budget.savings < 0 ? tone.danger : budget.savings === 0 ? tone.warn : tone.ok;
  const sorted = [...budget.items].sort((a, b) => (parseFloat(b.amount) || 0) - (parseFloat(a.amount) || 0));
  return (
    <>
      {/* Carte verte : salaire mensuel (agrandie) */}
      <section className={`relative mb-4 overflow-hidden rounded-[30px] px-6 pb-7 pt-6 ${ui.salaryGradient} ${ui.shadow}`}>
        {/* Cercles décoratifs */}
        <span aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute -bottom-16 right-10 size-36 rounded-full bg-white/[0.07]" />

        <div className="relative flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
              <Wallet size={26} />
            </span>
            <div className="min-w-0">
              <p className="text-base font-extrabold text-white">Salaire mensuel</p>
              <p className="truncate text-[13px] font-semibold text-white/80">{monthLabel}</p>
            </div>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-[#006747]">
            <CheckCircle2 size={15} /> Budget créé
          </span>
        </div>

        <p className="relative mt-6 truncate text-[40px] font-extrabold leading-none tracking-tight text-white">
          {formatAmount(salary)} <span className="text-lg font-bold text-white/80">FCFA</span>
        </p>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-3">
        <div className={`rounded-[22px] p-3.5 ${ui.spendBg}`}>
          <div className="mb-2.5 flex items-center">
            <span className={`mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${ui.accentBg}`}><Trash2 size={18} /></span>
            <span className={`text-[12.5px] font-semibold ${ui.body}`}>Dépenses prévues</span>
          </div>
          <p className={`truncate text-lg font-extrabold ${ui.accentText}`}>{formatAmount(budget.total_expenses)} <span className="text-xs">FCFA</span></p>
        </div>
        <div className={`rounded-[22px] p-3.5 ${t.soft}`}>
          <div className="mb-2.5 flex items-center">
            <span className={`mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${t.solid} ${t.onSolid}`}><PiggyBank size={20} /></span>
            <span className={`text-[12.5px] font-semibold ${ui.body}`}>{budget.savings < 0 ? "Déficit" : "Épargne potentielle"}</span>
          </div>
          <p className={`truncate text-lg font-extrabold ${t.text}`}>{formatAmount(Math.abs(budget.savings))} <span className="text-xs">FCFA</span></p>
        </div>
      </section>

      <button onClick={onEdit} className={`${btn.base} ${btn.primary} mb-5`}>
        <Pencil size={20} /> Modifier ce budget
      </button>

      {sorted.length > 0 && (
        <>
          <SectionTitle title="Détail des dépenses" sub="Ce que tu as prévu dans chaque catégorie" />
          <ul className={`mb-[18px] overflow-hidden rounded-[22px] border ${ui.gridSolid} ${ui.border}`}>
            {sorted.map((item, i) => {
              const amount = parseFloat(item.amount) || 0;
              return (
                <li key={item.id} className={`flex items-center px-3.5 py-3 ${i > 0 ? `border-t ${ui.border}` : ""}`}>
                  <span className={`mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}>
                    <CategoryIcon name={resolveIconKey(item.category)} />
                  </span>
                  <span className={`min-w-0 flex-1 break-words text-sm font-bold ${ui.text}`}>{budgetCategoryLabel(item.category.name)}</span>
                  <span className="text-right">
                    <span className={`block text-sm font-extrabold ${ui.text}`}>{formatAmount(amount)} FCFA</span>
                    <span className={`block text-[11.5px] font-semibold ${ui.body}`}>{salary > 0 ? Math.round((amount / salary) * 100) : 0}% du salaire</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <HistoryLink />
    </>
  );
}
