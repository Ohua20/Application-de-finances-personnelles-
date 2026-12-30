"use client";
import { budgetCategoryLabel } from "@/lib/category-label";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, ArrowRight, BadgeCheck, Brain, ChartNoAxesCombined, CircleAlert, Clock3,
  Lightbulb, PiggyBank, RefreshCw, ShieldCheck, Sparkles, Wallet,
} from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { DonutChart } from "@/components/home/donut-chart";
import type { ReactNode } from "react";
import { buildSlices, formatAmount, MONTH_NAMES } from "@/lib/home-utils";
import type { BudgetAdviceReport } from "@/lib/ai-budget-advice";
import type { BudgetDetail } from "@/types/budget";

const CHART_COLORS = ["#0C8A62", "#2F6BFF", "#F5B82E", "#9B5CF6", "#FF7A45", "#E84C8A", "#159BA8", "#7A8CA3"];

const card = "rounded-[24px] border border-[#dce9df] bg-white p-5 shadow-[0_6px_20px_rgba(23,59,43,.05)] dark:border-white/10 dark:bg-[#17271e]";
const titleCls = "text-base font-extrabold text-[#0B2239] dark:text-white";
const subCls = "text-xs font-medium text-slate-500 dark:text-slate-400";
const bodyCls = "text-[13px] font-medium leading-6 text-slate-600 dark:text-slate-300";

function formatCurrency(value: number) {
  return `${formatAmount(Math.round(Math.abs(value)))} FCFA`;
}

function AdviceShell({ children, monthLabel }: { children: ReactNode; monthLabel?: string }) {
  return (
    <main className="min-h-screen bg-[#f4f8f5] px-4 pb-28 pt-5 dark:bg-[#101914] sm:px-6 sm:pt-8">
      <div className="mx-auto max-w-3xl">
        <header className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#087553] via-[#086849] to-[#064a38] p-5 text-white shadow-[0_14px_32px_rgba(6,88,62,.18)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 size-60 rounded-full border border-white/10 shadow-[0_0_0_28px_rgba(255,255,255,.035),0_0_0_60px_rgba(255,255,255,.025)]" />
          <div className="relative">
            <div className="mb-5 flex items-center justify-between gap-3">
              <Link href="/dashboard/statistics" aria-label="Retour à l’analyse" className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/10 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <ArrowLeft size={19} />
              </Link>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-emerald-50"><Sparkles size={14} /> Coach IA</span>
            </div>
            <p className="text-[10px] font-extrabold tracking-[.18em] text-emerald-100/75">ANIBUDGET</p>
            <h1 className="mt-1 text-[30px] font-extrabold tracking-[-.05em] sm:text-[36px]">Analyse personnalisée</h1>
            <p className="mt-1.5 max-w-lg text-[13px] font-medium leading-5 text-emerald-50/85 sm:text-sm">Comprends tes dépenses et découvre ton plan d’action{monthLabel ? ` pour ${monthLabel.toLowerCase()}` : ""}.</p>
          </div>
        </header>
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}

function SectionHead({ Icon, title, sub, tone = "green" }: { Icon: typeof Wallet; title: string; sub?: string; tone?: "green" | "blue" }) {
  const c = tone === "green"
    ? "bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]"
    : "bg-sky-50 text-[#18558B] dark:bg-[#172B3E] dark:text-[#8DBFEA]";
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${c}`}><Icon size={20} /></span>
      <div><h2 className={titleCls}>{title}</h2>{sub && <p className={subCls}>{sub}</p>}</div>
    </div>
  );
}

function StatCard({ label, amount, prefix = "", note, Icon, tone }: {
  label: string; amount: number; prefix?: string; note: string; Icon: typeof Wallet; tone: "green" | "blue" | "gold";
}) {
  const colors = {
    green: "bg-[#E1F4EC] text-[#006747] dark:bg-[#14302A] dark:text-[#3DDC97]",
    blue: "bg-[#E4EEF9] text-[#18558B] dark:bg-[#172B3E] dark:text-[#8DBFEA]",
    gold: "bg-[#FBF0D8] text-[#A87821] dark:bg-[#382D18] dark:text-[#F0C66F]",
  }[tone];
  return (
    <article className="min-w-0 rounded-[22px] border border-[#dce9df] bg-white p-3.5 shadow-[0_6px_20px_rgba(23,59,43,.05)] dark:border-white/10 dark:bg-[#17271e] sm:p-5">
      <span className={`mb-3 grid size-10 place-items-center rounded-2xl ${colors}`}><Icon size={20} /></span>
      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 truncate text-lg font-extrabold tracking-tight text-[#0B2239] dark:text-white">
        {prefix}{formatAmount(Math.round(Math.abs(amount)))} <span className="text-[11px] font-bold text-slate-400">FCFA</span>
      </p>
      <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{note}</p>
    </article>
  );
}

export default function AdvicePage() {
  const params = useParams<{ id: string }>();
  const budgetId = params.id;
  const [budget, setBudget] = useState<BudgetDetail | null>(null);
  const [report, setReport] = useState<BudgetAdviceReport | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const requestedOnMount = useRef<string | null>(null);

  const loadAdvice = useCallback(async () => {
    if (!budgetId) return;
    setBusy(true);
    setError("");
    setNotFound(false);
    try {
      const [budgetResponse, adviceResponse] = await Promise.all([
        fetch(`/api/budgets/${encodeURIComponent(budgetId)}`, { cache: "no-store" }),
        fetch(`/api/budgets/${encodeURIComponent(budgetId)}/recommendations`, { method: "POST", cache: "no-store" }),
      ]);
      const budgetData = await budgetResponse.json();
      const adviceData = await adviceResponse.json();
      if (!budgetResponse.ok) {
        if (budgetResponse.status === 404) setNotFound(true);
        throw new Error(budgetData.message ?? "Impossible de charger ce budget.");
      }
      if (!adviceResponse.ok) throw new Error(adviceData.message ?? "Impossible de générer les conseils pour le moment.");
      setBudget({
        ...budgetData.budget,
        items: budgetData.budget.items ?? [],
        total_expenses: budgetData.total_expenses,
        savings: budgetData.savings,
      });
      setReport(adviceData.report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Une erreur inattendue est survenue.");
    } finally {
      setBusy(false);
    }
  }, [budgetId]);

  useEffect(() => {
    if (requestedOnMount.current === budgetId) return;
    requestedOnMount.current = budgetId;
    void loadAdvice();
  }, [loadAdvice]);

  /* ───────── Chargement ───────── */
  if (busy) {
    return (
      <AdviceShell>
        <div className="grid min-h-[55svh] place-items-center px-6">
          <div className="flex flex-col items-center text-center">
            <span className="mb-5 grid size-16 place-items-center rounded-[22px] bg-emerald-50 text-[#006747] shadow-[0_0_0_9px_rgba(0,103,71,0.07)] dark:bg-emerald-950/40 dark:text-[#3DDC97]">
              <Brain size={30} className="animate-pulse" />
            </span>
            <h1 className="text-xl font-extrabold text-[#0B2239] dark:text-white">L’IA analyse ton budget</h1>
            <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500 dark:text-slate-400">Elle prépare un diagnostic et des pistes concrètes pour mieux organiser ton mois.</p>
            <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full w-2/3 animate-pulse rounded-full bg-[#006747] dark:bg-[#3DDC97]" /></div>
          </div>
        </div>
      </AdviceShell>
    );
  }

  /* ───────── Pas de budget enregistré : écran de bienvenue ───────── */
  if (notFound) {
    const steps = [
      { Icon: Wallet, title: "Renseigne ton budget", text: "Indique ton salaire et tes dépenses prévues pour le mois." },
      { Icon: Brain, title: "Reçois ton analyse", text: "L’IA t’explique où va ton argent, en mots simples." },
      { Icon: PiggyBank, title: "Épargne pour tes objectifs", text: "Suis ton plan d’action et avance vers tes projets." },
    ];
    return (
      <AdviceShell>
        <div className="mx-auto max-w-xl">
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#005A3E] to-[#0E9F6E] px-6 pb-7 pt-6 text-white shadow-sm">
            <span aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-white/10" />
            <span aria-hidden className="pointer-events-none absolute -bottom-14 right-8 size-32 rounded-full bg-white/[0.07]" />
            <span className="relative grid size-14 place-items-center rounded-2xl bg-white/20"><Sparkles size={28} /></span>
            <h1 className="relative mt-5 text-[28px] font-extrabold leading-tight tracking-tight">Bienvenue sur AniBudget</h1>
            <p className="relative mt-2 max-w-sm text-[15px] font-medium leading-6 text-white/90">
              L’application qui te facilite la gestion de ton argent, pas à pas.
            </p>
          </section>

          <section className={`${card} mt-4`}>
            <h2 className={`${titleCls} mb-4`}>Comment ça marche ?</h2>
            <ol className="space-y-3">
              {steps.map(({ Icon, title, text }, i) => (
                <li key={title} className="flex items-center gap-3 rounded-[18px] bg-slate-50 p-3.5 dark:bg-white/5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]"><Icon size={20} /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#0B2239] dark:text-white">{i + 1}. {title}</p>
                    <p className="mt-0.5 text-[13px] leading-5 text-slate-500 dark:text-slate-400">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <Link href="/dashboard/budget" className="mt-4 flex items-center justify-center gap-2 rounded-full bg-[#006747] px-5 py-4 text-sm font-extrabold !text-white shadow-sm">
            Créer mon budget <ArrowRight size={17} className="!text-white" />
          </Link>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <ShieldCheck size={14} /> AniBudget ne touche jamais à ton argent.
          </p>
        </div>
      </AdviceShell>
    );
  }

  /* ───────── Erreur : réessayer ───────── */
  if (error || !budget || !report) {
    return (
      <AdviceShell>
        <div className="mx-auto max-w-xl">
          <section className="mt-7 rounded-[24px] border border-[#F1D9B0] bg-white p-6 text-center shadow-sm dark:border-[#59451F] dark:bg-[#17232E]">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#FFF3D7] text-[#A87821] dark:bg-[#382D18] dark:text-[#F0C66F]"><AlertTriangle size={25} /></span>
            <h1 className="mt-4 text-xl font-extrabold text-[#0B2239] dark:text-white">Les conseils ne sont pas disponibles</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{error || "Ce budget n’est pas disponible."}</p>
            <button type="button" onClick={() => void loadAdvice()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#006747] px-6 py-3 text-sm font-extrabold !text-white">
              <RefreshCw size={16} className="!text-white" /> Réessayer
            </button>
          </section>
        </div>
      </AdviceShell>
    );
  }

  const monthLabel = `${MONTH_NAMES[budget.month - 1]} ${budget.year}`;
  const salary = Number(budget.monthly_salary) || 0;
  const expenses = Number(budget.total_expenses) || 0;
  const remainder = salary - expenses;
  const savingsRate = salary > 0 ? (remainder / salary) * 100 : 0;
  const slices = buildSlices(budget.items);
  const categoryRows = [...budget.items]
    .map((item, index) => ({
      name: budgetCategoryLabel(item.category?.name ?? "Autre"),
      amount: Number(item.amount) || 0,
      share: salary > 0 ? ((Number(item.amount) || 0) / salary) * 100 : 0,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const spendWidth = salary > 0 ? Math.min(100, (expenses / salary) * 100) : 0;
  const isDeficit = remainder < 0;
  const spendPct = Math.round((expenses / Math.max(1, salary)) * 100);

  return (
    <AdviceShell monthLabel={monthLabel}>
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Chiffres clés */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <StatCard label="Revenu prévu" amount={salary} note="Base du budget" Icon={Wallet} tone="green" />
          <StatCard label="Dépenses" amount={expenses} note={`${spendPct} % du revenu`} Icon={ChartNoAxesCombined} tone="blue" />
          <StatCard label={isDeficit ? "Déficit" : "Reste prévu"} amount={remainder} prefix={isDeficit ? "−" : ""} note={`${Math.round(savingsRate)} % du revenu`} Icon={isDeficit ? CircleAlert : Target} tone={isDeficit ? "gold" : "green"} />
        </section>

        {/* Où va ton revenu */}
        <section className={card}>
          <SectionHead Icon={ChartNoAxesCombined} title="Où va ton revenu ?" sub={`Montants prévus pour ${monthLabel.toLowerCase()}`} />
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <div className="shrink-0">
              <DonutChart slices={slices} size={170} stroke={24}>
                <div className="flex flex-col items-center">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Dépenses</span>
                  <span className="max-w-[105px] truncate text-base font-extrabold text-[#0B2239] dark:text-white">{formatAmount(expenses)}</span>
                  <span className="text-[11px] font-bold text-slate-400">FCFA</span>
                </div>
              </DonutChart>
            </div>
            <div className="w-full flex-1">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300"><span>Prévu sur le revenu</span><span>{spendPct} %</span></div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <div className={`h-full rounded-full ${isDeficit ? "bg-[#E45656]" : "bg-[#006747] dark:bg-[#3DDC97]"}`} style={{ width: `${spendWidth}%` }} />
                {!isDeficit && remainder > 0 && <div className="h-full flex-1 bg-[#DCEFE3] dark:bg-[#1F4A37]" />}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5"><i className={`size-2 rounded-full ${isDeficit ? "bg-[#E45656]" : "bg-[#006747] dark:bg-[#3DDC97]"}`} />Dépenses {formatCurrency(expenses)}</span>
                <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#DCEFE3] dark:bg-[#1F4A37]" />{isDeficit ? "Dépassement" : `Reste ${formatCurrency(remainder)}`}</span>
              </div>
              <div className="mt-5 space-y-3.5">
                {categoryRows.slice(0, 6).map((item) => (
                  <div key={item.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2 font-bold text-[#0B2239] dark:text-white"><i className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} /><span className="truncate">{item.name}</span></span>
                      <span className="shrink-0 font-extrabold text-[#0B2239] dark:text-white">{formatAmount(item.amount)} <span className="text-xs font-semibold text-slate-400">· {Math.round(item.share)} %</span></span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, item.share))}%`, backgroundColor: item.color }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {isDeficit && <p className="mt-4 rounded-2xl border border-[#F0D1CE] bg-[#FFF4F2] px-4 py-3 text-[13px] font-semibold leading-5 text-[#9D4540] dark:border-[#653B37] dark:bg-[#301B19] dark:text-[#F0B9B1]">Tes dépenses prévues dépassent le revenu de {formatCurrency(remainder)}. L’IA tient compte de ce déficit dans le plan ci-dessous.</p>}
        </section>

        {/* Analyse de l'IA */}
        <section className="relative overflow-hidden rounded-[24px] border border-[#cfe6d7] bg-gradient-to-br from-white to-[#edf7ef] p-5 shadow-[0_8px_24px_rgba(23,59,43,.06)] dark:border-[#30513b] dark:from-[#17271e] dark:to-[#14271d] sm:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 size-40 rounded-full border border-[#62b586]/20 shadow-[0_0_0_18px_rgba(98,181,134,.05)]" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-[17px] bg-[#087553] text-white shadow-[0_5px_14px_rgba(8,117,83,.2)]"><Brain size={23} /></span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e0f2e6] px-3 py-1.5 text-xs font-bold text-[#087553] dark:bg-[#254532] dark:text-[#8ed8aa]"><Sparkles size={13} /> Analyse de l’IA</span>
            </div>
            <h2 className="mt-4 text-[21px] font-extrabold leading-snug tracking-[-.035em] text-[#17382a] dark:text-white">{report.title}</h2>
            <p className={`${bodyCls} mt-2 !text-sm !leading-7`}>{report.summary}</p>
            <div className="mt-4 rounded-2xl border border-[#d9eadf] bg-white/80 p-4 dark:border-white/10 dark:bg-black/10">
              <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold text-[#087553] dark:text-[#8ed8aa]"><Lightbulb size={16} /> Ce que montrent tes chiffres</p>
              <p className={bodyCls}>{report.diagnosis}</p>
            </div>
          </div>
        </section>

        {/* Points forts / à surveiller */}
        <section className="grid gap-3 sm:grid-cols-2">
          <article className="rounded-[24px] border border-emerald-200/70 bg-white p-5 shadow-sm dark:border-[#25513D] dark:bg-[#17232E]">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#006747] dark:text-[#3DDC97]"><BadgeCheck size={18} /> Ce que tu fais déjà bien</h2>
            {report.strengths.length
              ? <ul className="space-y-3.5">{report.strengths.map((item, index) => <li key={`${item.title}-${index}`}><p className="text-[13px] font-extrabold text-[#0B2239] dark:text-white">{item.title}</p><p className={`${bodyCls} mt-0.5`}>{item.detail}</p></li>)}</ul>
              : <p className={bodyCls}>L’IA n’a pas identifié de point précis à signaler.</p>}
          </article>
          <article className="rounded-[24px] border border-[#F1E2C3] bg-white p-5 shadow-sm dark:border-[#59451F] dark:bg-[#17232E]">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#A87821] dark:text-[#F0C66F]"><CircleAlert size={18} /> Points à surveiller</h2>
            {report.attentionPoints.length
              ? <ul className="space-y-3.5">{report.attentionPoints.map((item, index) => <li key={`${item.title}-${index}`}><p className="text-[13px] font-extrabold text-[#0B2239] dark:text-white">{item.title}</p><p className={`${bodyCls} mt-0.5`}>{item.detail}</p></li>)}</ul>
              : <p className={bodyCls}>Aucun point de vigilance majeur ne ressort de ce budget.</p>}
          </article>
        </section>

        {/* Plan d'action */}
        <section className={card}>
          <SectionHead Icon={Target} title="Ton plan d’action" sub="Des étapes concrètes, à ton rythme" tone="blue" />
          <ol className="space-y-3">
            {report.actionPlan.map((action, index) => (
              <li key={`${action.title}-${index}`} className="flex gap-3 rounded-[18px] bg-slate-50 p-4 dark:bg-white/5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#006747] text-sm font-extrabold text-white">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-[#0B2239] dark:text-white">{action.title}</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-500 dark:bg-white/10 dark:text-slate-300"><Clock3 size={12} />{action.timeframe}</span>
                  </div>
                  <p className={`${bodyCls} mt-1`}>{action.detail}</p>
                  {action.targetAmount > 0 && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-[#006747] dark:bg-emerald-950/60 dark:text-[#3DDC97]"><Target size={12} />Repère proposé : {formatCurrency(action.targetAmount)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Méthode */}
        <section className="rounded-[24px] border border-sky-200/70 bg-gradient-to-br from-white to-[#F2F7FC] p-5 shadow-sm dark:border-[#28415A] dark:from-[#17232E] dark:to-[#14202B]">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#24496C] dark:text-[#A9C8E6]"><Lightbulb size={18} />{report.method.title}</h2>
          <p className={`${bodyCls} mt-2`}>{report.method.explanation}</p>
          <ol className="mt-3 space-y-2.5">
            {report.method.steps.map((step, index) => (
              <li key={`${index}-${step}`} className="flex gap-3 text-[13px] font-semibold leading-6 text-slate-600 dark:text-slate-300">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-extrabold text-[#18558B] dark:bg-[#203A50] dark:text-[#A9C8E6]">{index + 1}</span>{step}
              </li>
            ))}
          </ol>
        </section>

        <div className="flex items-start gap-2 px-1 text-xs font-medium leading-5 text-slate-500 dark:text-slate-400">
          <ShieldCheck size={15} className="mt-0.5 shrink-0" />
          <p>Cette analyse éducative est produite à partir des montants de ce budget. Elle ne remplace pas un conseil financier professionnel. Les montants de ton budget sont transmis de manière sécurisée au service d’IA pour générer cette analyse.</p>
        </div>

        <Link href="/dashboard/budget" className="flex items-center justify-center gap-2 rounded-full bg-[#006747] px-5 py-4 text-sm font-extrabold !text-white shadow-sm">
          Ajuster mon budget <ArrowRight size={17} className="!text-white" />
        </Link>
      </div>
    </AdviceShell>
  );
}
