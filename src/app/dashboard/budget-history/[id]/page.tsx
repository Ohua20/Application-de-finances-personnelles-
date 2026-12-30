"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, CloudOff, PiggyBank, RefreshCw, Wallet } from "lucide-react";
import type { BudgetDetail } from "@/types/budget";
import { api } from "@/lib/api";
import { MONTH_NAMES, formatAmount } from "@/lib/home-utils";
import { buildDetailSlices, buildSuggestions } from "@/lib/budget-utils";
import { budgetCategoryLabel } from "@/lib/category-label";
import { btn, tone, ui } from "@/lib/home-styles";
import { HistoryShell } from "@/components/budget/history-shell";
import { Spinner } from "@/components/ui/spinner";
import { CategoryIcon } from "@/components/ui/category-icon";
import { DonutChart } from "@/components/home/donut-chart";

export default function BudgetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<BudgetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const res = await api<any>(`/budgets/${id}`);
      if (!res.ok) throw new Error("Budget introuvable");
      setDetail({
        ...res.data.budget,
        items: res.data.budget.items ?? [],
        total_expenses: res.data.total_expenses,
        savings: res.data.savings,
      });
    } catch (e) {
      console.log("Erreur chargement détail budget:", e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  if (error || !detail) {
    return (
      <div className={`flex min-h-screen items-center justify-center p-6 ${ui.pageBg}`}>
        <div className={`flex w-full max-w-md flex-col items-center rounded-[28px] p-[26px] text-center ${ui.cardSolid}`}>
          <CloudOff size={44} className={ui.accentText} />
          <h1 className={`mb-1.5 mt-3.5 text-lg font-extrabold ${ui.text}`}>Budget introuvable</h1>
          <p className={`mb-[18px] text-sm font-semibold ${ui.body}`}>Impossible de charger ce budget pour le moment.</p>
          <button className={`${btn.base} ${btn.primary} !w-auto px-6 !py-3`} onClick={() => { setLoading(true); load(); }}>
            <RefreshCw size={18} /> Réessayer
          </button>
          <Link href="/dashboard/budget-history" className={`mt-3.5 text-sm font-extrabold ${ui.accentText}`}>Retour</Link>
        </div>
      </div>
    );
  }

  // ───────── Valeurs calculées ─────────
  const salary = parseFloat(detail.monthly_salary) || 0;
  const expenses = detail.total_expenses ?? 0;
  const savings = typeof detail.savings === "number" ? detail.savings : salary - expenses;
  const monthLabel = `${MONTH_NAMES[detail.month - 1]} ${detail.year}`;
  const isDeficit = savings < 0;
  const isEqual = savings === 0;
  const t = isDeficit ? tone.danger : isEqual ? tone.warn : tone.ok;
  const StatusIcon = isDeficit ? AlertCircle : isEqual ? AlertTriangle : CheckCircle2;

  const slices = buildDetailSlices(detail.items, savings, "#1FBF8F");
  const suggestions = buildSuggestions(detail.items);
  const totalCut = suggestions.reduce((s, x) => s + x.cut, 0);
  const savingsPct = salary > 0 ? Math.round((savings / salary) * 100) : 0;
  const bigItems = detail.items
    .map((it) => ({ name: budgetCategoryLabel(it.category?.name ?? ""), amount: parseFloat(it.amount) || 0 }))
    .filter((it) => salary > 0 && (it.amount / salary) * 100 >= 35);

  const statusText = isDeficit
    ? `Ce mois-là, tu dépensais ${formatAmount(Math.abs(savings))} FCFA de plus que ton salaire. Il fallait réduire au moins ce montant pour retrouver l'équilibre.`
    : isEqual
    ? "Ce mois-là, tu dépensais tout ton salaire : aucune marge pour les imprévus."
    : `Ce mois-là, tu épargnais ${formatAmount(savings)} FCFA (${savingsPct}% de ton salaire). À ce rythme, cela fait ${formatAmount(savings * 12)} FCFA par an.`;

  const totalNote = isDeficit
    ? totalCut >= Math.abs(savings)
      ? "Ces réductions suffisent à combler ton déficit."
      : `Il resterait encore ${formatAmount(Math.abs(savings) - totalCut)} FCFA de déficit à trouver.`
    : `Ton épargne passerait de ${formatAmount(savings)} à ${formatAmount(savings + totalCut)} FCFA par mois.`;

  const columns = [
    { label: "Salaire mensuel", value: salary, soft: ui.accentSoft, fg: ui.accentText, Icon: Wallet },
    { label: "Dépenses prévues", value: expenses, soft: tone.warn.soft, fg: tone.warn.text, Icon: Wallet },
    { label: isDeficit ? "Déficit" : "Épargne potentielle", value: Math.abs(savings), soft: t.soft, fg: t.text, Icon: PiggyBank },
  ];

  const chartLabel = isDeficit ? "Dépenses" : "Salaire";
  const chartValue = isDeficit ? expenses : salary;
  const Heading = ({ title, sub }: { title: string; sub: string }) => (
    <div className="mb-3">
      <h2 className={`text-[19px] font-extrabold tracking-tight ${ui.heading}`}>{title}</h2>
      <p className={`text-[13px] ${ui.muted}`}>{sub}</p>
    </div>
  );

  return (
    <HistoryShell title={monthLabel} subtitle="Retrouve la répartition de ton salaire et les conseils de ce mois." backHref="/dashboard/budget-history">
      {/* Résumé */}
      <section className="mb-5 grid grid-cols-3 rounded-[24px] border border-[#dce9df] bg-white p-4 shadow-[0_6px_20px_rgba(23,59,43,.05)] dark:border-white/10 dark:bg-[#17271e] sm:p-5">
        {columns.map(({ label, value, soft, fg, Icon }, i) => (
          <div key={label} className={`px-2 ${i === 0 ? "pl-0" : `border-l ${ui.border}`}`}>
            <span className={`flex h-[38px] w-[38px] items-center justify-center rounded-full ${soft} ${fg}`}><Icon size={20} /></span>
            <p className={`mt-2 min-h-8 text-xs font-semibold ${ui.body}`}>{label}</p>
            <p className={`truncate text-[17px] font-extrabold ${ui.text}`}>{formatAmount(value)}</p>
            <p className={`text-xs font-bold ${ui.body}`}>FCFA</p>
          </div>
        ))}
      </section>

      {/* Disque */}
      <Heading
        title="Où va ton salaire ?"
        sub={isDeficit ? "100% de tes dépenses, réparties par catégorie" : "100% de ton salaire, réparti par catégorie"}
      />
      <section className="mb-[22px] rounded-[24px] border border-[#dce9df] bg-white p-[18px] shadow-[0_6px_20px_rgba(23,59,43,.05)] dark:border-white/10 dark:bg-[#17271e]">
        {slices.length > 0 ? (
          <>
            <div className="flex justify-center">
              <DonutChart slices={slices} size={210} stroke={34}>
                <div className="flex w-[120px] flex-col items-center">
                  <span className={`text-[12.5px] font-bold ${ui.body}`}>{chartLabel}</span>
                  <span className={`max-w-full truncate text-[22px] font-extrabold ${ui.text}`}>{formatAmount(chartValue)}</span>
                  <span className={`text-xs font-bold ${ui.body}`}>FCFA</span>
                </div>
              </DonutChart>
            </div>
            <ul className="mt-[18px]">
              {slices.map((s, i) => (
                <li key={`${s.name}-${i}`} className={`flex items-center py-[9px] ${i > 0 ? `border-t ${ui.border}` : ""}`}>
                  <span className="mr-2.5 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className={`flex-1 truncate text-sm font-bold ${ui.text}`}>{s.name}</span>
                  <span className={`mr-2.5 text-[13px] font-semibold ${ui.body}`}>{formatAmount(s.amount)} FCFA</span>
                  <span className={`min-w-[46px] text-right text-sm font-extrabold ${ui.text}`}>{s.pct}%</span>
                </li>
              ))}
              <li className={`flex items-center border-t py-[9px] ${ui.border}`}>
                <span className={`ml-[22px] flex-1 text-sm font-bold ${ui.text}`}>Total</span>
                <span className={`text-sm font-extrabold ${ui.text}`}>100%</span>
              </li>
            </ul>
          </>
        ) : (
          <p className={`text-[13.5px] font-semibold ${ui.text}`}>Aucune dépense n'a été enregistrée pour ce mois.</p>
        )}
      </section>

      {/* Simulation calculée + analyse IA à la demande */}
      <Heading title="Simulation de réductions" sub="Estimations calculées à partir de ce budget" />
      <Link href={`/dashboard/advice/${detail.id}`} className="mb-3.5 flex items-center justify-between rounded-[20px] border border-[#CFE9D9] bg-gradient-to-br from-white to-[#F1F8F3] p-3.5 text-[13px] font-extrabold text-[#08704F] shadow-sm dark:border-[#25513D] dark:from-[#151D19] dark:to-[#14271D] dark:text-[#73D6AA]">
        Voir les conseils détaillés de l’IA <ArrowRight size={17} />
      </Link>

      <div className={`mb-2.5 flex items-start gap-3 rounded-[20px] border p-3.5 ${t.soft} ${t.border}`}>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${t.solid} ${t.onSolid}`}><StatusIcon size={24} /></span>
        <p className={`flex-1 text-[13.5px] font-bold leading-[19px] ${t.text}`}>{statusText}</p>
      </div>

      {bigItems.map((it, i) => (
        <div key={`big-${i}`} className={`mb-2.5 flex items-start gap-3 rounded-[20px] border p-3.5 ${tone.warn.soft} ${tone.warn.border}`}>
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone.warn.solid} text-white`}><AlertTriangle size={22} /></span>
          <p className={`flex-1 text-[13.5px] font-bold leading-[19px] ${tone.warn.text}`}>
            « {it.name} » pèse {Math.round((it.amount / salary) * 100)}% de ton salaire.
          </p>
        </div>
      ))}

      {suggestions.map((s) => (
        <div key={s.name} className={`mb-2.5 flex items-start gap-3 rounded-[20px] border p-3.5 ${ui.gridSolid} ${ui.border}`}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FDEFC8] text-[#F0A72E] dark:bg-[rgba(245,184,46,0.18)]">
            <CategoryIcon name={s.icon} size={22} />
          </span>
          <div className="flex-1">
            <p className={`text-[14.5px] font-extrabold leading-5 ${ui.text}`}>
              Si tu réduis « {s.name} » de {formatAmount(s.cut)} FCFA (−{s.cutPct}%)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[`+${formatAmount(s.cut)} FCFA / mois`, `+${formatAmount(s.cut * 12)} FCFA / an`].map((txt) => (
                <span key={txt} className={`rounded-xl px-2.5 py-1 text-[12.5px] font-extrabold ${tone.ok.soft} ${tone.ok.text}`}>{txt}</span>
              ))}
            </div>
          </div>
        </div>
      ))}

      {suggestions.length > 0 && (
        <section className={`mb-3.5 mt-1 rounded-[28px] p-[18px] ${ui.salaryGradient} ${ui.shadow}`}>
          <h3 className="mb-3 text-sm font-bold text-white/90">
            En appliquant {suggestions.length > 1 ? "ces réductions" : "cette réduction"}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {[["Tu économises par mois", totalCut], ["Soit par an", totalCut * 12]].map(([l, v]) => (
              <div key={l as string} className="rounded-[18px] bg-white/[0.16] p-3">
                <p className="mb-1 text-xs font-semibold text-white/85">{l}</p>
                <p className="truncate text-[19px] font-extrabold text-white">{formatAmount(v as number)} <span className="text-xs">FCFA</span></p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] font-semibold leading-[19px] text-white/90">{totalNote}</p>
        </section>
      )}

      <p className={`mt-1 text-center text-xs font-semibold leading-[17px] ${ui.body}`}>
        Estimations calculées à partir de tes dépenses de {monthLabel}.
      </p>
    </HistoryShell>
  );
}
