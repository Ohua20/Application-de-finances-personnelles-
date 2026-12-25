"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronRight, History, PlusCircle } from "lucide-react";
import type { Budget, BudgetDetail } from "@/types/budget";
import { api } from "@/lib/api";
import { MONTH_NAMES, formatAmount } from "@/lib/home-utils";
import { btn, tone, ui } from "@/lib/home-styles";
import { HistoryShell } from "@/components/budget/history-shell";
import { Spinner } from "@/components/ui/spinner";

function HistoryContent() {
  const params = useSearchParams();
  const saved = params.get("saved");
  const savedMonth = params.get("month");
  const savedYear = params.get("year");

  const [loading, setLoading] = useState(true);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [details, setDetails] = useState<Record<number, BudgetDetail>>({});
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api<{ budgets: Budget[] }>("/budgets");
        const list = [...(res.data.budgets ?? [])].sort((a, b) => b.year - a.year || b.month - a.month);
        setBudgets(list);

        // Détail de chaque mois pour l'aperçu (dépenses, épargne)
        const entries = await Promise.all(
          list.map(async (b) => {
            try {
              const d = await api<any>(`/budgets/${b.id}`);
              const detail: BudgetDetail = {
                ...d.data.budget,
                items: d.data.budget.items ?? [],
                total_expenses: d.data.total_expenses,
                savings: d.data.savings,
              };
              return [b.id, detail] as const;
            } catch {
              return null;
            }
          })
        );
        const map: Record<number, BudgetDetail> = {};
        entries.forEach((e) => { if (e) map[e[0]] = e[1]; });
        setDetails(map);
      } catch (e) {
        console.log("Erreur chargement historique:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Bandeau de confirmation affiché quelques secondes après un enregistrement
  useEffect(() => {
    if (!saved) return;
    setShowBanner(true);
    const timer = setTimeout(() => setShowBanner(false), 5000);
    return () => clearTimeout(timer);
  }, [saved, savedMonth, savedYear]);

  if (loading) return <Spinner />;

  const loaded = Object.values(details);
  const totalSavings = loaded.reduce((s, d) => s + (d.savings ?? 0), 0);
  const years = Array.from(new Set(budgets.map((b) => b.year)));
  const bannerMonth = savedMonth && savedYear && MONTH_NAMES[Number(savedMonth) - 1]
    ? `${MONTH_NAMES[Number(savedMonth) - 1]} ${savedYear}` : "";

  const renderBudget = (b: Budget) => {
    const detail = details[b.id];
    const salary = parseFloat(b.monthly_salary) || 0;
    const isNew = showBanner && !!saved && String(b.month) === savedMonth && String(b.year) === savedYear;
    const t = !detail ? null : detail.savings < 0 ? tone.danger : detail.savings === 0 ? tone.warn : tone.ok;
    const status = !detail ? "" : detail.savings < 0 ? "déficit" : detail.savings === 0 ? "équilibré" : "épargne";
    const spentPct = detail && salary > 0 ? (detail.total_expenses / salary) * 100 : 0;

    return (
      <Link
        key={b.id}
        href={`/dashboard/budget-history/${b.id}`}
        className={`mb-3 block rounded-[22px] border bg-white p-4 shadow-[0_5px_18px_rgba(23,59,43,.06)] transition hover:-translate-y-0.5 hover:shadow-md dark:bg-[#17271e] sm:p-5 ${isNew ? `border-[1.5px] ${tone.ok.border}` : "border-[#dce9df] dark:border-white/10"}`}
      >
        <div className="flex items-center">
          <span className="mr-3 flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-[#e4f3e8] text-[#087553] dark:bg-[#254532] dark:text-[#8ed8aa]">
            <CalendarDays size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className={`text-[15px] font-extrabold ${ui.text}`}>{MONTH_NAMES[b.month - 1]} {b.year}</span>
              {isNew && <span className={`rounded-[10px] px-2 py-0.5 text-[10.5px] font-extrabold ${tone.ok.solid} ${tone.ok.onSolid}`}>Enregistré</span>}
            </div>
            <p className={`mt-0.5 text-[12.5px] font-semibold ${ui.body}`}>Salaire : {formatAmount(salary)} FCFA</p>
          </div>
          {t && detail && (
            <span className="mr-2 text-right">
              <span className={`block text-[14.5px] font-extrabold ${t.text}`}>{formatAmount(Math.abs(detail.savings))} FCFA</span>
              <span className={`block text-[11px] font-bold ${ui.body}`}>{status}</span>
            </span>
          )}
          <ChevronRight size={18} className={ui.body} />
        </div>

        {t && detail && (
          <>
            <div className={`mt-3 h-2 overflow-hidden rounded-full ${ui.trackBg}`}>
              <div className={`h-full rounded-full ${t.solid}`} style={{ width: `${Math.max(0, Math.min(spentPct, 100))}%` }} />
            </div>
            <p className={`mt-1.5 text-[11.5px] font-semibold ${ui.body}`}>{Math.round(spentPct)}% du salaire dépensé</p>
          </>
        )}
      </Link>
    );
  };

  return (
    <HistoryShell title="Historique des budgets" subtitle="Retrouve tes budgets et ouvre un mois pour voir son détail." backHref="/dashboard/profile">
      {showBanner && !!saved && (
        <div className={`mb-3 flex items-center rounded-[22px] border-[1.5px] p-3.5 ${tone.ok.soft} ${tone.ok.border} ${ui.shadow}`}>
          <span className={`mr-3 flex h-10 w-10 items-center justify-center rounded-full ${tone.ok.solid} ${tone.ok.onSolid}`}><Check size={22} /></span>
          <div>
            <p className={`text-[14.5px] font-extrabold ${tone.ok.text}`}>
              {saved === "updated" ? "Budget mis à jour avec succès" : "Budget enregistré avec succès"}
            </p>
            {bannerMonth && <p className={`text-[12.5px] font-semibold ${ui.body}`}>{bannerMonth}</p>}
          </div>
        </div>
      )}

      {budgets.length === 0 ? (
        <section className="flex flex-col items-center rounded-[26px] border border-[#dce9df] bg-white p-7 text-center shadow-sm dark:border-white/10 dark:bg-[#17271e]">
          <span className={`flex h-[84px] w-[84px] items-center justify-center rounded-full border-[1.5px] ${ui.accentSoft} ${ui.accentRing} ${ui.accentText}`}>
            <History size={44} />
          </span>
          <h2 className={`mb-2 mt-[18px] text-xl font-extrabold ${ui.text}`}>Aucun budget enregistré</h2>
          <p className={`mb-[22px] text-sm font-semibold leading-[21px] ${ui.body}`}>
            Dès que tu enregistres un budget, il apparaît ici avec ses dépenses et ton épargne.
          </p>
          <Link href="/dashboard/budget" className={`${btn.base} ${btn.primary} !w-auto px-7`}>
            <PlusCircle size={20} /> Créer mon budget
          </Link>
        </section>
      ) : (
        <>
          {loaded.length > 0 && (
            <section className="mb-[18px] rounded-[24px] border border-[#d1e8d8] bg-gradient-to-br from-white to-[#eaf6ed] p-5 shadow-sm dark:border-[#30513b] dark:from-[#17271e] dark:to-[#14271d]">
              <h2 className="mb-3 text-base font-extrabold tracking-tight text-[#17382a] dark:text-white">Bilan de tes budgets</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[18px] border border-[#dce9df] bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
                  <p className="mb-1 text-xs font-semibold text-[#65776b] dark:text-slate-300">Budgets enregistrés</p>
                  <p className="text-lg font-extrabold text-[#087553] dark:text-[#8ed8aa]">{budgets.length}</p>
                </div>
                <div className="rounded-[18px] border border-[#dce9df] bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
                  <p className="mb-1 text-xs font-semibold text-[#65776b] dark:text-slate-300">{totalSavings < 0 ? "Déficit cumulé" : "Épargne cumulée"}</p>
                  <p className="truncate text-lg font-extrabold text-[#087553] dark:text-[#8ed8aa]">{formatAmount(Math.abs(totalSavings))} <span className="text-xs">FCFA</span></p>
                </div>
              </div>
            </section>
          )}

          {years.map((year) => (
            <div key={year}>
              <div className="mb-3 mt-2 flex items-center gap-3">
                <h2 className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#718579] dark:text-[#9bb2a3]">{year}</h2>
                <span aria-hidden="true" className="h-px flex-1 bg-[#dce8df] dark:bg-white/10" />
              </div>
              {budgets.filter((b) => b.year === year).map(renderBudget)}
            </div>
          ))}
        </>
      )}
    </HistoryShell>
  );
}

// useSearchParams doit être dans un <Suspense> avec Next.js
export default function BudgetHistoryPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <HistoryContent />
    </Suspense>
  );
}
