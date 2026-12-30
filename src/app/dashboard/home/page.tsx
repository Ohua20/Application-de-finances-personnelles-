"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, BarChart3, Brain, Calendar, Lightbulb, PiggyBank,
  ShieldCheck, Wallet, ChevronRight, Plus,
} from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import type { Project } from "@/lib/projects";
import { iconFor } from "@/lib/goals";
import { CategoryIcon } from "@/components/ui/category-icon";
import { MonthPicker } from "@/components/ui/month-picker";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useTheme } from "@/context/theme-context";
import { usePeriod } from "@/context/period-context";
import { budgetCategoryLabel } from "@/lib/category-label";

// ═════════════════════════════════════════════════════════════
// Page d'accueil (après connexion) : tout est dans ce seul fichier
// ═════════════════════════════════════════════════════════════

const MONTH_NAMES = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
const MONTH_SHORT = [
  "Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin",
  "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc.",
];

// Palette de l'écran : l'équivalent de getPalette() (classes Tailwind clair / sombre)
const P = {
  pageBg: "bg-[#F5F7F6] dark:bg-[#0F0F0F]",
  heading: "text-[#0F1F1B] dark:text-white",
  headerGradient: "bg-[#F5F7F6] dark:bg-[#0F0F0F]",
  salaryGradient: "bg-gradient-to-br from-[#139B73] to-[#46C5A0] dark:from-[#127A5C] dark:to-[#1FA67F]",
  accentBg: "bg-[#18558B] dark:bg-[#3A8AD1]",
  accentSoft: "bg-[#C7DCEC] dark:bg-[rgba(90,160,225,0.18)]",
  accentText: "text-[#18558B] dark:text-[#8DBFEA]",
  accentRing: "border-[#18558B] dark:border-[#8DBFEA]",
  positiveText: "text-[#006747] dark:text-[#3DDC97]",
  positiveBg: "bg-[#006747] dark:bg-[#3DDC97]",
  positiveSoft: "bg-[rgba(0,103,71,0.08)] dark:bg-[rgba(61,220,151,0.10)]",
  onPositive: "text-white dark:text-[#072A20]",
  cardSolid: "bg-[#D9D9D9] dark:bg-[#17232E]",
  gridSolid: "bg-[#EBEBEB] dark:bg-[#121C25]",
  spendBg: "bg-[#E4EEF9] dark:bg-[#172B3E]",
  saveBg: "bg-[#E1F4EC] dark:bg-[#14302A]",
  border: "border-[rgba(11,34,57,0.14)] dark:border-white/10",
  trackBg: "bg-[rgba(11,34,57,0.14)] dark:bg-white/10",
  title: "text-[#0B2239] dark:text-[#EAF2F8]",
  body: "text-[#2F4A63] dark:text-[#A9BCCD]",
  errorText: "text-[#D9314C] dark:text-[#FF4C6B]",
  shadow: "shadow-[0_8px_18px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.35)]",
};

type Category = { id: number; name: string; icon: string | null };
type BudgetItem = { id: number; amount: string; category: Category };
type Budget = { id: number; month: number; year: number; monthly_salary: string };
type BudgetDetail = Budget & { items: BudgetItem[]; total_expenses: number; savings: number };

const BENEFITS = [
  { Icon: Calendar, title: "Planifiez votre mois", description: "Anticipez vos dépenses avant le début du mois." },
  { Icon: Brain, title: "Conseils intelligents", description: "L'IA vous aide à mieux gérer votre argent." },
  { Icon: Target, title: "Atteignez vos objectifs", description: "Épargnez et réalisez vos projets." },
  { Icon: ShieldCheck, title: "Simple et sécurisé", description: "Vos données sont protégées." },
];

const formatAmount = (n: number) =>
  Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

const periodKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
};

// ───────── Courbe de la carte : évolue avec les budgets mensuels ─────────
const TREND_W = 300;
const X_MIN = 7;  // en % de la largeur
const X_MAX = 93;

type TrendPoint = { x: number; y: number; label: string };

function buildTrend(history: Budget[], activePeriod: string) {
  const sorted = [...history].sort((a, b) => a.year - b.year || a.month - b.month);
  const index = sorted.findIndex((b) => periodKey(b.year, b.month) === activePeriod);
  const end = index >= 0 ? index : sorted.length - 1;
  const windowed = sorted.slice(Math.max(0, end - 5), end + 1); // jusqu'à 6 mois, le mois choisi à droite
  const real = windowed.length >= 2;

  const raw = windowed.map((b, i) => ({
    value: parseFloat(b.monthly_salary) || 0,
    label: i === 0 || i === windowed.length - 1 ? MONTH_SHORT[b.month - 1].replace(".", "") : "",
  }));

  const values = raw.map((r) => r.value);
  const firstValue = values[0] ?? 0;
  const maxChange = Math.max(...values.map((value) => Math.abs(value - firstValue)), 0);

  const points: TrendPoint[] = raw.map((r, i) => {
    const change = maxChange === 0 ? 0 : (r.value - firstValue) / maxChange;
    return {
      x: raw.length === 1 ? 50 : X_MIN + (i / (raw.length - 1)) * (X_MAX - X_MIN),
      y: 50 - change * 32,
      label: r.label,
    };
  });

  const path = points.length > 1
    ? [[0, points[0].y], ...points.map((p) => [(p.x / 100) * TREND_W, p.y]), [TREND_W, points[points.length - 1].y]] as [number, number][]
    : points.map((p) => [(p.x / 100) * TREND_W, p.y] as [number, number]);

  const line = path.reduce((d, point, i) => {
    if (i === 0) return `M ${point[0]} ${point[1]}`;
    const previous = path[i - 1];
    const middle = (previous[0] + point[0]) / 2;
    return `${d} C ${middle} ${previous[1]}, ${middle} ${point[1]}, ${point[0]} ${point[1]}`;
  }, "");

  return { points, real, line, area: real ? `${line} L ${TREND_W} 100 L 0 100 Z` : "" };
}

export default function HomePage() {
  const { mode } = useTheme();
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [currentBudget, setCurrentBudget] = useState<BudgetDetail | null>(null);
  const [budgetHistory, setBudgetHistory] = useState<Budget[]>([]);
  const { period: selectedPeriod, setPeriod } = usePeriod();
  const [projects, setProjects] = useState<Project[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [profileRes, listRes, projectsRes] = await Promise.all([
        fetch("/api/profile", { cache: "no-store" }),
        fetch("/api/budgets"),
        fetch("/api/projects", { cache: "no-store" }),
      ]);
      const profileData = await profileRes.json();
      setUsername(profileData?.profile?.username ?? "");
      const projectsData = await projectsRes.json();
      setProjects((projectsData?.projects ?? []) as Project[]);

      const listData = await listRes.json();
      const budgets = ((listData.budgets ?? []) as Budget[]).sort((a, b) => b.year - a.year || b.month - a.month);
      setBudgetHistory(budgets);
      const match = budgets.find((b) => periodKey(b.year, b.month) === selectedPeriod) ?? null;

      if (match) {
        const detailRes = await fetch(`/api/budgets/${match.id}`);
        const detailData = await detailRes.json();
        setCurrentBudget({
          ...detailData.budget,
          items: detailData.budget.items ?? [],
          total_expenses: detailData.total_expenses,
          savings: detailData.savings,
        });
      } else {
        setCurrentBudget(null);
      }
    } catch (error) {
      console.log("Erreur chargement accueil:", error);
    } finally {
      setLoading(false);
    }
  }, [selectedPeriod]);

  function changePeriod(value: string) {
    setLoading(true);
    setPeriod(value);
  }


  // Charge au démarrage + recharge quand on revient sur l'onglet (équivalent de useFocusEffect)
  useEffect(() => {
    loadData();
    window.addEventListener("focus", loadData);
    return () => window.removeEventListener("focus", loadData);
  }, [loadData]);

  if (loading) {
    return (
      <div className={`flex min-h-screen items-center justify-center ${P.pageBg}`}>
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#00704F]/25 border-t-[#00704F]" />
      </div>
    );
  }

  const now = new Date();
  const activePeriod = selectedPeriod || periodKey(now.getFullYear(), now.getMonth() + 1);
  const [selectedYear, selectedMonth] = activePeriod.split("-").map(Number);
  const monthLabel = `${MONTH_NAMES[(selectedMonth || now.getMonth() + 1) - 1]} ${selectedYear || now.getFullYear()}`;
  const budgetPeriods = new Set(budgetHistory.map((b) => periodKey(b.year, b.month)));
  const hasBudget = currentBudget !== null;

  // Objectifs actifs créés pendant le mois sélectionné
  const periodProjects = projects.filter((project) => {
    if (project.status !== "active" || !project.created_at) return false;
    const d = new Date(project.created_at);
    return d.getFullYear() === selectedYear && d.getMonth() + 1 === selectedMonth;
  });

  const salary = currentBudget ? parseFloat(currentBudget.monthly_salary) || 0 : 0;
  const trend = currentBudget
    ? buildTrend(budgetHistory, activePeriod)
    : null;

  return (
    <div className={`min-h-screen pb-4 ${P.pageBg}`}>
      <header className={`relative z-20 px-5 pb-5 pt-7 ${P.headerGradient}`}>
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <Image src={mode === "dark" ? "/images/LogoWhite.png" : "/images/LogoBlack.png"} alt="AniBudget" width={57} height={64} priority className="h-16 w-auto shrink-0 object-contain" />
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold ${P.body}`}>{getGreeting()}</p>
            <h1 className={`truncate text-xl font-extrabold tracking-tight ${P.heading}`}>{username || "Bienvenue"}</h1>
          </div>
          <NotificationBell />
        </div>

        <div className="mx-auto mt-4 flex max-w-3xl items-center justify-between gap-3">
          <p className={`text-[13px] font-medium ${P.body}`}>Votre budget mensuel</p>

          {/* Sélecteur de mois : ouvre un calendrier complet */}
          <MonthPicker value={activePeriod} onChange={(value) => void changePeriod(value)} availablePeriods={budgetPeriods} />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5">
        {/* ───────── CAS 1 : SANS BUDGET ───────── */}
        {!hasBudget && (
          <>
            <section className={`mb-5 rounded-[28px] p-[18px] ${P.cardSolid} ${P.shadow}`}>
              <div className="flex items-center">
                <div className={`mr-3.5 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[1.5px] ${P.accentSoft} ${P.accentRing} ${P.accentText}`}>
                  <Lightbulb size={28} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className={`mb-1 text-lg font-extrabold ${P.accentText}`}>Commencez maintenant</h2>
                  <p className={`text-sm font-semibold leading-5 ${P.body}`}>
                    Vous n'avez pas encore créé de budget pour {monthLabel}. Cliquez ci-dessous pour le configurer.
                  </p>
                </div>
              </div>

              <Link
                href="/dashboard/budget"
                className={`mt-[18px] flex items-center justify-between rounded-full p-2.5 !text-white transition active:scale-[0.99] ${P.accentBg}`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.18]"><Wallet size={22} /></span>
                <span className="text-[17px] font-extrabold">Créer mon budget</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.18]"><ArrowRight size={22} /></span>
              </Link>
            </section>

            {/* Pourquoi utiliser AniBudget ? */}
            <section className="mb-4">
              <h2 className={`mb-3 text-xl font-extrabold tracking-tight ${P.heading}`}>Pourquoi utiliser AniBudget ?</h2>
              <div className={`grid grid-cols-2 overflow-hidden rounded-[26px] border ${P.gridSolid} ${P.border}`}>
                {BENEFITS.map(({ Icon, title, description }, i) => (
                  <div
                    key={title}
                    className={`min-h-[176px] p-4 ${i % 2 === 0 ? `border-r ${P.border}` : ""} ${i < 2 ? `border-b ${P.border}` : ""}`}
                  >
                    <div className={`mb-3 flex h-[50px] w-[50px] items-center justify-center rounded-full border-[1.5px] ${P.accentSoft} ${P.accentRing} ${P.accentText}`}>
                      <Icon size={24} />
                    </div>
                    <h3 className={`mb-1.5 text-base font-extrabold ${P.accentText}`}>{title}</h3>
                    <p className={`text-[13.5px] font-semibold leading-[19px] ${P.body}`}>{description}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Message de motivation */}
            <section className={`flex items-center rounded-[22px] px-4 py-3.5 ${P.positiveSoft}`}>
              <Target size={42} className={`mr-3 shrink-0 ${P.positiveText}`} />
              <p className={`flex-1 text-[15px] font-bold leading-[21px] ${P.accentText}`}>
                Un meilleur contrôle aujourd'hui, une plus grande liberté demain !
              </p>
            </section>
          </>
        )}

        {/* ───────── CAS 2 : AVEC BUDGET ───────── */}
        {hasBudget && currentBudget && trend && (
          <>
            {/* Carte revenu : courbe de l'évolution des budgets mensuels */}
            <Link
              href="/dashboard/budget"
              aria-label="Voir mon budget"
              className={`relative mb-4 block overflow-hidden rounded-[26px] !text-white ${P.salaryGradient} ${P.shadow}`}
            >
              <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/10" />
              <span aria-hidden="true" className="pointer-events-none absolute -left-14 top-28 size-36 rounded-full bg-white/[0.06]" />

              <div className="relative z-10 flex items-start justify-between gap-3 px-4 pt-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] !text-white/75">Revenu prévu</span>
                  <p className="mt-1 truncate text-[25px] font-extrabold leading-none tracking-tight !text-white">
                    {formatAmount(salary)} <span className="text-base font-bold !text-white/85">FCFA</span>
                  </p>
                  <p className="mt-1 text-[10px] font-semibold !text-white/75">Budget de {monthLabel}</p>
                </div>
              </div>

              {/* Courbe */}
              <div className="relative z-10 mt-1 h-[50px]">
                <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
                  <defs>
                    <linearGradient id="home-curve-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="white" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="white" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="34" x2="300" y2="34" stroke="white" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="62" x2="300" y2="62" stroke="white" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
                  <path d={trend.area} fill="url(#home-curve-fill)" />
                  <path d={trend.line} fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>

                {trend.points.map((point, i) => {
                  const isLast = i === trend.points.length - 1;
                  if (!isLast && !trend.real) return null;
                  return (
                    <span
                      key={i}
                      aria-hidden="true"
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ${
                        isLast ? "size-3 ring-[6px] ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.7)]" : "size-1.5 opacity-80"
                      }`}
                      style={{ left: `${point.x}%`, top: `${point.y}%` }}
                    />
                  );
                })}
              </div>

              {/* Mois de la courbe */}
              <div className="relative z-10 h-4">
                {trend.points.map((point, i) => point.label && (
                  <span
                    key={i}
                    className={`absolute top-0 -translate-x-1/2 text-[11px] font-bold ${i === trend.points.length - 1 ? "!text-white" : "!text-white/65"}`}
                    style={{ left: `${point.x}%` }}
                  >
                    {point.label}
                  </span>
                ))}
              </div>
              <p className="relative z-10 pb-3 text-center text-[10px] font-semibold !text-white/75">Courbe évolutive des budgets mensuels</p>

            </Link>

            <section className="mb-4 grid grid-cols-2 gap-3">
              <article className={`rounded-[21px] p-3.5 ${P.spendBg}`}>
                <div className="mb-2.5 flex items-center gap-2">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full text-white ${P.accentBg}`}><BarChart3 size={18}/></span>
                  <span className={`text-[12px] font-semibold ${P.body}`}>Dépenses prévues</span>
                </div>
                <p className={`truncate text-[17px] font-extrabold ${P.accentText}`}>{formatAmount(currentBudget.total_expenses)} <span className="text-[10px]">FCFA</span></p>
              </article>
              <article className={`rounded-[21px] p-3.5 ${P.saveBg}`}>
                <div className="mb-2.5 flex items-center gap-2">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${P.positiveBg} ${P.onPositive}`}><PiggyBank size={19}/></span>
                  <span className={`text-[12px] font-semibold ${P.body}`}>Épargne potentielle</span>
                </div>
                <p className={`truncate text-[17px] font-extrabold ${currentBudget.savings >= 0 ? P.positiveText : P.errorText}`}>{formatAmount(currentBudget.savings)} <span className="text-[10px]">FCFA</span></p>
              </article>
            </section>

            {/* Dépenses prévues : juste avant les objectifs */}
            <section className="mb-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div><h2 className={`text-[16px] font-extrabold ${P.heading}`}>Dépenses prévues</h2><p className={`mt-0.5 text-xs ${P.body}`}>Quelques postes de votre budget</p></div>
                <Link href="/dashboard/budget" className={`flex shrink-0 items-center gap-1 text-[13px] font-extrabold ${P.accentText} dark:!text-white`}>Voir tout <ChevronRight size={16}/></Link>
              </div>
              <div className={`overflow-hidden rounded-[22px] border px-4 ${P.gridSolid} ${P.border}`}>
                {currentBudget.items.length ? currentBudget.items.slice(-3).reverse().map((item, index, rows) => {
                  const amount = Number(item.amount) || 0;
                  const share = currentBudget.total_expenses > 0 ? Math.round((amount / currentBudget.total_expenses) * 100) : 0;
                  return <div key={item.id} className={`flex items-center gap-3 py-3 ${index < rows.length - 1 ? `border-b ${P.border}` : ""}`}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E1F4EC] text-[#006747] dark:bg-[#14302A] dark:text-[#3DDC97]"><CategoryIcon name={item.category.icon ?? "pricetag-outline"} size={19}/></span>
                    <div className="min-w-0 flex-1"><p className={`truncate text-sm font-bold ${P.title}`}>{budgetCategoryLabel(item.category.name)}</p><p className={`mt-0.5 text-xs ${P.body}`}>{share}% des dépenses planifiées</p></div>
                    <strong className={`shrink-0 text-sm ${P.title}`}>{formatAmount(amount)} <span className={`text-[10px] font-semibold ${P.body}`}>FCFA</span></strong>
                  </div>;
                }) : <p className={`py-4 text-sm ${P.body}`}>Aucune dépense n’est planifiée pour ce mois.</p>}
              </div>
            </section>

            {/* Vos objectifs : dernière section de la page */}
            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <div><h2 className={`text-[17px] font-extrabold tracking-tight ${P.heading}`}>Vos objectifs</h2><p className={`mt-0.5 text-xs ${P.body}`}>Le chemin vers vos projets</p></div>
                <Link href="/dashboard/projects" className={`flex shrink-0 items-center gap-1 text-[13px] font-extrabold ${P.accentText} dark:!text-white`}>Tout voir <ChevronRight size={16}/></Link>
              </div>
              {periodProjects.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {periodProjects.slice(0, 2).map((project) => {
                    const { Icon: GoalIcon, tint, iconBg } = iconFor(project.name);
                    return (
                    <Link key={project.id} href={`/dashboard/projects/${project.id}`} className={`rounded-[22px] border p-4 transition hover:-translate-y-0.5 ${P.gridSolid} ${P.border} ${P.shadow}`}>
                      <div className="flex items-center gap-3">
                        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconBg} ${tint}`}><GoalIcon size={19}/></span>
                        <div className="min-w-0 flex-1">
                          <h3 className={`truncate text-sm font-extrabold ${P.title}`}>{project.name}</h3>
                          <p className={`mt-0.5 text-xs ${P.body}`}>{formatAmount(project.saved_amount)} / {formatAmount(project.target_amount)} FCFA</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${P.accentSoft} ${P.accentText}`}>{Math.round(project.progress_percent)}%</span>
                      </div>
                      <div className={`mt-3 h-2 overflow-hidden rounded-full ${P.trackBg}`}><div className={`h-full rounded-full ${P.positiveBg}`} style={{width:`${Math.max(0,Math.min(project.progress_percent,100))}%`}}/></div>
                    </Link>
                    );
                  })}
                </div>
              ) : (
                <Link href="/dashboard/projects?start=1" className={`flex items-center justify-center gap-2 rounded-[22px] border border-dashed py-4 text-sm font-extrabold ${P.accentText} dark:!text-white ${P.border} ${P.gridSolid}`}><Plus size={16} />Créer un objectif</Link>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
