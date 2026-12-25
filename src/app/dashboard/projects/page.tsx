"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Lightbulb, PiggyBank, Plus, Wallet } from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { Ring, clamp, formatAmount, toGoal, type Project } from "@/lib/goals";
import { usePeriod } from "@/context/period-context";

type BudgetLite = { salary: number; expenses: number; savings: number };

export default function GoalsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [budget, setBudget] = useState<BudgetLite | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startMode, setStartMode] = useState(false);
  const { period } = usePeriod();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const startParam = new URLSearchParams(window.location.search).has("start");
    setStartMode(startParam);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Impossible de charger tes objectifs.");
      const list = (data.projects ?? data ?? []) as Project[];
      setProjects(list);

      if (list.length === 0 || startParam) {
        try {
          const b = await fetch("/api/budgets", { cache: "no-store" }).then((r) => r.json());
          const [selYear, selMonth] = period.split("-").map(Number);
          const entries = (b.budgets ?? []) as { id: number; month: number; year: number }[];
          const current = entries.find((e) => e.month === selMonth && e.year === selYear);
          if (current) {
            const d = await fetch(`/api/budgets/${current.id}`, { cache: "no-store" }).then((r) => r.json());
            setBudget({ salary: Number(d.budget?.monthly_salary) || 0, expenses: Number(d.total_expenses) || 0, savings: Number(d.savings) || 0 });
          }
        } catch { /* Le budget reste facultatif pour consulter les objectifs. */ }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { void load(); }, [load]);

  // Seuls les objectifs créés pendant le mois sélectionné sont affichés
  const [selYear, selMonth] = period.split("-").map(Number);
  const periodProjects = projects.filter((p) => {
    if (!p.created_at) return false;
    const d = new Date(p.created_at);
    return d.getFullYear() === selYear && d.getMonth() + 1 === selMonth;
  });
  const goals = useMemo(() => periodProjects.map((p) => toGoal(p)), [periodProjects]);
  const main = useMemo(() => [...goals].sort((a, b) => Number(a.pct >= 100) - Number(b.pct >= 100) || b.pct - a.pct)[0], [goals]);
  const others = goals.filter((g) => g.id !== main?.id);
  const card = "mb-3 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#17232E]";
  const savable = budget ? Math.max(0, budget.savings) : 0;
  const tips = budget ? [
    savable > 0 ? `Avec ton budget actuel, tu peux mettre de côté environ ${formatAmount(savable)} FCFA par mois, soit ${formatAmount(savable * 12)} FCFA sur un an.` : "Ton budget est serré ce mois-ci : commence par un petit objectif pour prendre le rythme.",
    "Choisis un objectif précis (un téléphone, un voyage…) : on économise mieux quand on sait pour quoi.",
    "Paie-toi en premier : mets ta part d’épargne de côté dès que ton revenu arrive.",
  ] : [
    "Choisis un objectif précis (un téléphone, un voyage…) : on économise mieux quand on sait pour quoi.",
    "Même 10 000 FCFA mis de côté chaque mois te rapprochent de ton but.",
  ];

  return <main className="min-h-screen bg-[#F5F7F6] px-5 pb-8 pt-7 dark:bg-[#0F0F0F]">
    <div className="mx-auto max-w-3xl">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div><h1 className="text-[26px] font-extrabold tracking-tight text-[#0B2239] dark:text-white">Mes objectifs à atteindre</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Atteins tes rêves, étape par étape.</p></div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/dashboard/projects/new" aria-label="Créer un objectif" className="grid size-10 place-items-center rounded-full bg-[#006747] !text-white shadow-sm"><Plus size={20} className="!text-white" /></Link>
        </div>
      </header>

      {error && <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</div>}

      {loading ? <div className="grid min-h-56 place-items-center"><div className="size-9 animate-spin rounded-full border-4 border-[#006747]/20 border-t-[#006747]" /></div>
      : !main || startMode ? <>
        <section className="mb-4 rounded-[24px] border border-emerald-950/10 bg-white p-6 text-center shadow-sm dark:border-white/10 dark:bg-[#17232E]">
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]"><Target size={23} /></span>
          <h2 className="text-lg font-extrabold text-[#0B2239] dark:text-white">Tu n’as pas encore d’objectif</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">Commence par un premier rêve : acheter un téléphone, voyager, lancer ton projet…</p>
          <Link href="/dashboard/projects/new" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#006747] px-5 py-2.5 text-sm font-bold !text-white">Créer un objectif <ArrowRight size={16} className="!text-white" /></Link>
        </section>

        {budget && <section className="mb-4 grid grid-cols-3 gap-3">
          <article className="rounded-[21px] bg-[#E4EEF9] p-3.5 dark:bg-[#172B3E]"><span className="mb-2 grid size-8 place-items-center rounded-full bg-[#18558B] text-white dark:bg-[#3A8AD1]"><Wallet size={16} /></span><p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Revenu du mois</p><p className="mt-0.5 truncate text-sm font-extrabold text-[#18558B] dark:text-[#8DBFEA]">{formatAmount(budget.salary)}</p></article>
          <article className="rounded-[21px] bg-[#F3EDFB] p-3.5 dark:bg-[#251C3A]"><span className="mb-2 grid size-8 place-items-center rounded-full bg-[#7B61D1] text-white"><Wallet size={16} /></span><p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Dépenses prévues</p><p className="mt-0.5 truncate text-sm font-extrabold text-[#5B43AE] dark:text-[#B9A8F0]">{formatAmount(budget.expenses)}</p></article>
          <article className="rounded-[21px] bg-[#E1F4EC] p-3.5 dark:bg-[#14302A]"><span className="mb-2 grid size-8 place-items-center rounded-full bg-[#006747] text-white dark:bg-[#3DDC97] dark:text-[#072A20]"><PiggyBank size={17} /></span><p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tu peux épargner</p><p className={`mt-0.5 truncate text-sm font-extrabold ${budget.savings >= 0 ? "text-[#006747] dark:text-[#3DDC97]" : "text-red-600 dark:text-red-300"}`}>{formatAmount(budget.savings)}</p></article>
        </section>}

        <section className="rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#17232E]">
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[#0B2239] dark:text-white"><Lightbulb size={17} className="text-[#F0B34D]" />Petits conseils pour démarrer</h2>
          <ul className="grid gap-2">{tips.map((t) => <li key={t} className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:bg-white/5 dark:text-slate-300">{t}</li>)}</ul>
        </section>
      </>
      : <>
        <Link href={`/dashboard/projects/${main.id}?from=list`} className="relative mb-4 block overflow-hidden rounded-[26px] bg-gradient-to-br from-[#005A3E] to-[#0E9F6E] p-5 text-white shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] !text-white">Objectif principal</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="min-w-0"><h2 className="truncate text-xl font-extrabold !text-white">{main.name}</h2><p className="mt-2 text-[30px] font-extrabold leading-none tracking-tight !text-white">{formatAmount(main.target)} <span className="text-xs font-bold !text-white">FCFA</span></p><p className="mt-2 text-xs font-medium !text-white">{formatAmount(main.saved)} déjà épargnés</p></div>
            <Ring pct={main.pct} />
          </div>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-[11px] font-bold !text-white"><CalendarClock size={13} />Temps restant : {main.monthsLeft} mois</div>
          <div className="mt-4 flex items-center justify-between rounded-full bg-white px-5 py-3 text-sm font-extrabold text-[#006747]">Continuer l’épargne <ArrowRight size={16} /></div>
        </Link>

        {others.map((g) => <Link key={g.id} href={`/dashboard/projects/${g.id}?from=list`} className={`${card} flex items-center gap-3`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${g.iconBg} ${g.tint}`}><g.Icon size={20} /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2"><p className="truncate text-sm font-extrabold text-[#0B2239] dark:text-white">{g.name}</p><strong className="text-xs font-extrabold text-[#006747] dark:text-[#3DDC97]">{g.pct} %</strong></div>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-400">{formatAmount(g.saved)} / {formatAmount(g.target)} FCFA</p>
            <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-[#006747] dark:bg-[#3DDC97]" style={{ width: `${clamp(g.pct, 0, 100)}%` }} /></div>
          </div>
        </Link>)}

        <Link href="/dashboard/projects/new" className="mt-1 flex w-full items-center justify-center gap-2 rounded-[22px] border border-dashed border-[#006747]/40 py-4 text-sm font-extrabold text-black dark:border-white/40 dark:text-white"><Plus size={16} />Ajouter un objectif</Link>
      </>}
    </div>
  </main>;
}
