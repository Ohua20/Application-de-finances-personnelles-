"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Brain, ChartNoAxesColumnIncreasing, CircleCheck, Lightbulb, PiggyBank, Sparkles, TriangleAlert, Wallet } from "lucide-react";
import { MonthPicker } from "@/components/ui/month-picker";
import { usePeriod } from "@/context/period-context";
import { budgetCategoryLabel } from "@/lib/category-label";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const SHORT = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
const COLORS = ["#7B61D1", "#30A77B", "#53A4D8", "#F0B34D", "#E27878", "#6F8297", "#B771C8", "#66B6AC"];
const UP = "#E5484D"; // dépenses en hausse = mauvais
const DOWN = "#0E9F6E"; // dépenses en baisse = bon
const RISE = "#0E9F6E"; // courbe en hausse = vert (façon bourse)
const FALL = "#E5484D"; // courbe en baisse = rouge
const formatAmount = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const compact = (v: number) => Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1).replace(".0", "")} M` : `${Math.round(v / 1000)} k`;
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatAmount(Math.abs(v))}`;
const periodKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Classement automatique (estimation par mots-clés) pour la règle 50 / 30 / 20
const NEEDS = /loyer|logement|alimen|nourrit|course|march[ée]|transport|carburant|sant[ée]|pharma|[ée]lectr|eau|facture|[ée]ducation|scolar|[ée]cole|assurance|cr[ée]dit|dette|forfait|t[ée]l[ée]phone|internet/i;
const WANTS = /loisir|sortie|restau|shopping|v[êe]tement|abonnement|divertis|voyage|cadeau|beaut[ée]|jeu|netflix|canal|f[êe]te/i;
const kindOf = (name: string): "besoins" | "envies" | "autres" => NEEDS.test(name) ? "besoins" : WANTS.test(name) ? "envies" : "autres";

type Budget = { id: number; month: number; year: number; monthly_salary: string };
type BudgetItem = { id: number; amount: string; category: { id: number; name: string; icon: string | null } };
type BudgetDetail = Budget & { items: BudgetItem[]; total_expenses: number; savings: number };
type TrendMonth = { month: number; year: number; expenses: number; salary: number };
type Advice = { tone: "alert" | "tip" | "good"; title: string; text: string };

function Donut({ items, total, month, year }: { items: { name: string; amount: number; color: string }[]; total: number; month: string; year: number }) {
  const size = 140;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return <div className="relative grid size-[140px] shrink-0 place-items-center justify-self-center">
    <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-slate-200 dark:stroke-white/10" />
      {items.map((item, index) => {
        const length = total > 0 ? item.amount / total * circumference : 0;
        const visible = Math.max(length - (items.length > 1 ? 2.5 : 0), 0);
        const circle = <circle key={`${item.name}-${index}`} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={item.color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${visible} ${circumference - visible}`} strokeDashoffset={-offset} />;
        offset += length;
        return circle;
      })}
    </svg>
    <div className="flex flex-col items-center text-center"><strong className="text-[17px] font-extrabold leading-tight text-[#0B2239] dark:text-white">{month}</strong><span className="text-[11px] font-bold text-slate-500 dark:text-slate-300">{year}</span></div>
  </div>;
}

// Courbe lissée (Catmull-Rom → Bézier)
function smooth(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  return d;
}

// Un tronçon lissé par mois, pour pouvoir colorer chaque variation
function segments(pts: { x: number; y: number }[]) {
  return pts.slice(0, -1).map((_, i) => {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    return `M ${p1.x} ${p1.y} C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  });
}

function TradingChart({ history }: { history: TrendMonth[] }) {
  const W = 640, H = 270, L = 12, R = 62, T = 14, B = 28;
  const n = history.length;
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // Échelle centrée sur les dépenses pour que leur évolution reste lisible.
  const values = history.map((h) => h.expenses).filter((v) => v > 0);
  if (values.length === 0) values.push(0);
  const lo = Math.min(...values), hi = Math.max(...values);
  const pad = (hi - lo || hi || 1) * 0.12;
  const min = lo - pad, max = hi + pad;
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : i / (n - 1) * (W - L - R));
  const y = (v: number) => T + (1 - (v - min) / (max - min || 1)) * (H - T - B);
  const pts = history.map((h, i) => ({ x: x(i), y: y(h.expenses) }));
  const line = smooth(pts);
  const area = `${line} L ${pts[n - 1].x} ${H - B} L ${pts[0].x} ${H - B} Z`;
  const color = history[n - 1].expenses >= history[Math.max(0, n - 2)].expenses ? RISE : FALL;
  const segs = segments(pts);
  const active = hover ?? n - 1;
  const cur = history[active];
  const prev = history[active - 1];
  const change = prev && prev.expenses > 0 ? (cur.expenses - prev.expenses) / prev.expenses * 100 : null;
  const ticks = [0, 1, 2, 3].map((i) => min + (max - min) * i / 3);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width * W;
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(p.x - px) < Math.abs(pts[best].x - px)) best = i; });
    setHover(best);
  }

  const badge = (yy: number, label: string, fill: string) => <g>
    <rect x={W - R + 2} y={yy - 9} width={58} height={18} rx={4} fill={fill} />
    <text x={W - R + 31} y={yy + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">{label}</text>
  </g>;

  return <div>
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{MONTHS[cur.month - 1]} {cur.year} · Dépenses prévues</p>
        <p className="text-2xl font-extrabold tracking-tight text-[#0B2239] dark:text-white">{formatAmount(cur.expenses)} <span className="text-xs font-bold text-slate-400">FCFA</span></p>
      </div>
      {change !== null && <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-extrabold text-white" style={{ background: change > 0 ? RISE : FALL }}>{change > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{change > 0 ? "+" : ""}{change.toFixed(1)} %</span>}
    </div>
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y select-none" role="img" aria-label="Courbe d’évolution des dépenses planifiées" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
      <defs><linearGradient id="tc-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".30" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity=".09" /><text x={W - R + 8} y={y(v) + 3.5} fontSize="10" className="fill-slate-400">{compact(v)}</text></g>)}
      {history.map((h, i) => <g key={periodKey(h.year, h.month)}><line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="currentColor" strokeOpacity=".05" />{(n <= 8 || i % 2 === n % 2) && <text x={x(i)} y={H - 9} textAnchor="middle" fontSize="10" className="fill-slate-400">{SHORT[h.month - 1]}</text>}</g>)}
      {n > 1 && <path d={area} fill="url(#tc-fill)" />}
      {segs.map((d, i) => <path key={i} d={d} fill="none" stroke={history[i + 1].expenses >= history[i].expenses ? RISE : FALL} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
      <line x1={L} x2={W - R} y1={pts[n - 1].y} y2={pts[n - 1].y} stroke={color} strokeDasharray="3 4" strokeOpacity=".7" />
      {badge(pts[n - 1].y, compact(history[n - 1].expenses), color)}
      {hover !== null && <g>
        <line x1={pts[active].x} x2={pts[active].x} y1={T} y2={H - B} stroke="currentColor" strokeOpacity=".35" strokeDasharray="4 4" />
        <line x1={L} x2={W - R} y1={pts[active].y} y2={pts[active].y} stroke="currentColor" strokeOpacity=".35" strokeDasharray="4 4" />
        {active !== n - 1 && badge(pts[active].y, compact(cur.expenses), "#0B2239")}
      </g>}
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === active ? 5.5 : 3} fill={color} stroke="#fff" strokeWidth="2" />)}
    </svg>
    <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
      <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: RISE }} />Hausse</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: FALL }} />Baisse</span>
    </div>
  </div>;
}

export default function StatisticsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [details, setDetails] = useState<Record<string, BudgetDetail>>({});
  const { period: selectedPeriod, setPeriod } = usePeriod();
  const [reduction, setReduction] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetail = useCallback(async (entry: Budget) => {
    const response = await fetch(`/api/budgets/${entry.id}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.message || "Impossible de charger ce budget.");
    return { ...data.budget, items: data.budget.items ?? [], total_expenses: data.total_expenses, savings: data.savings } as BudgetDetail;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/budgets", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || "Impossible de charger les budgets.");
      const entries = ((data.budgets ?? []) as Budget[]).sort((a, b) => b.year - a.year || b.month - a.month);
      setBudgets(entries);
      const loaded = await Promise.all(entries.slice(0, 12).map(async (entry) => { try { return await loadDetail(entry); } catch { return null; } }));
      const map: Record<string, BudgetDetail> = {};
      loaded.forEach((d) => { if (d) map[periodKey(d.year, d.month)] = d; });
      setDetails(map);
      if (entries.some((e) => periodKey(e.year, e.month) === selectedPeriod) && !map[selectedPeriod]) setError("Impossible de charger ce budget.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }, [loadDetail, selectedPeriod]);

  useEffect(() => { void load(); }, [load]);

  async function selectPeriod(value: string) {
    setPeriod(value);
    if (details[value]) return;
    const [year, month] = value.split("-").map(Number);
    const match = budgets.find((item) => item.year === year && item.month === month);
    if (!match) return;
    setLoading(true);
    try { const d = await loadDetail(match); setDetails((p) => ({ ...p, [value]: d })); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Impossible de charger ce budget."); }
    finally { setLoading(false); }
  }

  const budgetPeriods = useMemo(() => new Set(budgets.map((entry) => periodKey(entry.year, entry.month))), [budgets]);
  const budget = details[selectedPeriod] ?? null;
  const [selYear, selMonth] = selectedPeriod ? selectedPeriod.split("-").map(Number) : [0, 0];
  const monthLabel = selectedPeriod ? `${MONTHS[selMonth - 1]} ${selYear}` : "Ce mois";
  const daysInMonth = selectedPeriod ? new Date(selYear, selMonth, 0).getDate() : 30;

  // Budget du mois précédent enregistré (pour comparer)
  const previous = useMemo(() => {
    const idx = budgets.findIndex((b) => periodKey(b.year, b.month) === selectedPeriod);
    const prevEntry = idx >= 0 ? budgets[idx + 1] : undefined;
    return prevEntry ? details[periodKey(prevEntry.year, prevEntry.month)] ?? null : null;
  }, [budgets, details, selectedPeriod]);
  const prevMap = useMemo(() => new Map((previous?.items ?? []).map((i) => [budgetCategoryLabel(i.category.name), Number(i.amount) || 0])), [previous]);

  // Historique jusqu'au mois sélectionné, façon "cours de bourse"
  const history = useMemo<TrendMonth[]>(() => {
    const asc = [...budgets].reverse().map((b) => details[periodKey(b.year, b.month)]).filter((d): d is BudgetDetail => !!d)
      .map((d) => ({ month: d.month, year: d.year, expenses: Number(d.total_expenses) || 0, salary: Number(d.monthly_salary) || 0 }));
    const upto = asc.findIndex((h) => periodKey(h.year, h.month) === selectedPeriod);
    return (upto >= 0 ? asc.slice(0, upto + 1) : asc).slice(-12);
  }, [budgets, details, selectedPeriod]);

  const categories = useMemo(() => (budget?.items ?? []).map((item, index) => ({
    name: budgetCategoryLabel(item.category.name),
    icon: item.category.icon,
    amount: Number(item.amount) || 0,
    kind: kindOf(item.category.name),
    color: COLORS[index % COLORS.length],
  })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount), [budget]);

  // Donut : 4 plus gros postes + « Autres » regroupé, comme sur la maquette
  const donutItems = useMemo<{ name: string; amount: number; color: string }[]>(() => {
    if (categories.length <= 5) return categories;
    const rest = categories.slice(4);
    return [...categories.slice(0, 4), { name: `Autres (${rest.length})`, amount: rest.reduce((s, c) => s + c.amount, 0), color: "#6F8297" }];
  }, [categories]);

  const total = Number(budget?.total_expenses) || 0;
  const salary = Number(budget?.monthly_salary) || 0;
  const savings = Number(budget?.savings) || 0;
  const prevTotal = Number(previous?.total_expenses) || 0;
  const deltaPct = prevTotal > 0 ? (total - prevTotal) / prevTotal * 100 : null;
  const prevMonthLabel = previous ? MONTHS[previous.month - 1].toLowerCase() : "";
  const prevSavings = Number(previous?.savings) || 0;
  const savingsGain = prevSavings > 0 && savings > prevSavings ? Math.round((savings - prevSavings) / prevSavings * 100) : 0;
  const spendDrop = prevTotal > 0 && total < prevTotal ? Math.round((prevTotal - total) / prevTotal * 100) : 0;
  const goodNews = savingsGain > 0 ? `Tu as économisé ${savingsGain} % de plus que le mois dernier.` : spendDrop > 0 ? `Tes dépenses ont baissé de ${spendDrop} % par rapport au mois dernier.` : "";
  const topCategory = categories[0];
  const topShare = topCategory && total ? Math.round(topCategory.amount / total * 100) : 0;
  const top3Share = total ? Math.round(categories.slice(0, 3).reduce((s, c) => s + c.amount, 0) / total * 100) : 0;
  const expenseRate = salary > 0 ? Math.min(100, Math.round(total / salary * 100)) : 0;
  const expenseExcess = salary > 0 ? Math.max(0, total - salary) : 0;
  const savingsRate = salary > 0 ? Math.round(savings / salary * 100) : 0;
  const perDay = total / daysInMonth;
  const sumKind = (k: string) => categories.filter((c) => c.kind === k).reduce((s, c) => s + c.amount, 0);
  const needsAmt = sumKind("besoins");
  const wantsAmt = sumKind("envies") + sumKind("autres");
  const pctOf = (v: number) => salary > 0 ? Math.round(v / salary * 100) : 0;
  const needsPct = pctOf(needsAmt), wantsPct = pctOf(wantsAmt);
  const score = salary > 0 && budget ? Math.round(clamp(savingsRate / 20, 0, 1) * 50 + (needsPct <= 50 ? 20 : needsPct <= 60 ? 12 : 4) + (wantsPct <= 30 ? 15 : wantsPct <= 40 ? 8 : 3) + (topShare <= 40 ? 15 : topShare <= 55 ? 8 : 3)) : 0;
  const verdict = score >= 75 ? "Solide" : score >= 50 ? "Correct" : score >= 30 ? "À surveiller" : "Fragile";
  const scoreColor = score >= 75 ? DOWN : score >= 50 ? "#F0B34D" : UP;

  // Simulateur d'économies
  const flexible = categories.filter((c) => c.kind !== "besoins");
  const pool = flexible.length ? flexible : categories;
  const poolTotal = pool.reduce((s, c) => s + c.amount, 0);
  const monthlySaved = poolTotal * reduction / 100;
  const newSavingsRate = salary > 0 ? Math.round((savings + monthlySaved) / salary * 100) : 0;

  const advice = useMemo<Advice[]>(() => {
    if (!budget) return [];
    const list: Advice[] = [];
    const flexName = pool[0]?.name;
    if (savings < 0) list.push({ tone: "alert", title: "Ton budget est en déficit", text: `Tu prévois de dépenser ${formatAmount(Math.abs(savings))} FCFA de plus que ton revenu. Mon conseil : commence par couper dans les postes non essentiels${flexName ? `, surtout « ${flexName} »` : ""}, avant de toucher aux besoins vitaux.` });
    else if (savingsRate < 10) list.push({ tone: "alert", title: `Épargne trop faible (${savingsRate} %)`, text: `Les spécialistes recommandent d’épargner au moins 10 %, idéalement 20 % du revenu. Il te manque ${formatAmount(Math.max(0, salary * 0.2 - savings))} FCFA par mois pour atteindre 20 %.` });
    else if (savingsRate >= 20) list.push({ tone: "good", title: `Excellent taux d’épargne (${savingsRate} %)`, text: `Tu mets de côté ${formatAmount(savings)} FCFA par mois, soit ${formatAmount(savings * 12)} FCFA sur un an. Garde ce rythme et place cet argent plutôt que de le laisser dormir sur ton compte courant.` });
    else list.push({ tone: "tip", title: `Tu es sur la bonne voie (${savingsRate} %)`, text: `Il te manque ${formatAmount(salary * 0.2 - savings)} FCFA par mois pour atteindre les 20 % conseillés. Une petite baisse sur tes dépenses non essentielles suffit souvent.` });
    if (topCategory && topShare > 35) list.push({ tone: "tip", title: `« ${topCategory.name} » pèse ${topShare} % de ton budget`, text: `C’est ton plus gros poste. Négocie ou compare les prix : une baisse de 10 % te fait gagner ${formatAmount(topCategory.amount * 0.1)} FCFA par mois, soit ${formatAmount(topCategory.amount * 1.2)} FCFA par an.` });
    if (wantsPct > 30) list.push({ tone: "tip", title: `Envies et autres dépenses : ${wantsPct} % du revenu`, text: `La règle 50/30/20 conseille 30 % maximum. En revenant à 30 %, tu libères ${formatAmount(wantsAmt - salary * 0.3)} FCFA par mois.` });
    if (needsPct > 50) list.push({ tone: "tip", title: `Besoins essentiels : ${needsPct} % du revenu`, text: "Au-dessus de 50 %, ton budget manque de marge. Cherche à réduire les gros postes fixes (loyer, transport, abonnements) plutôt que de rogner sur les petits achats." });
    if (prevTotal > 0) {
      const diff = total - prevTotal;
      const pct = Math.round(Math.abs(diff) / prevTotal * 100);
      const bigger = categories.map((c) => ({ name: c.name, d: c.amount - (prevMap.get(c.name) ?? 0) })).sort((a, b) => b.d - a.d)[0];
      if (diff > 0) list.push({ tone: "alert", title: `Dépenses en hausse de ${pct} % vs le mois précédent`, text: `+${formatAmount(diff)} FCFA.${bigger && bigger.d > 0 ? ` La plus forte hausse vient de « ${bigger.name} » (+${formatAmount(bigger.d)} FCFA).` : ""} Vérifie si cette hausse est ponctuelle ou durable.` });
      else if (diff < 0) list.push({ tone: "good", title: `Dépenses en baisse de ${pct} % vs le mois précédent`, text: `Tu économises ${formatAmount(Math.abs(diff))} FCFA par rapport au mois dernier. Bravo, pense à virer cette différence directement sur ton épargne.` });
    }
    if (savings > 0 && total > 0) {
      const months = Math.ceil(total * 3 / savings);
      list.push({ tone: "tip", title: "Constitue ton fonds d’urgence", text: `L’objectif classique est de couvrir 3 mois de dépenses, soit ${formatAmount(total * 3)} FCFA. À ${formatAmount(savings)} FCFA d’épargne par mois, tu y arrives en ${months} mois.` });
      list.push({ tone: "tip", title: "Paie-toi en premier", text: `Programme un virement de ${formatAmount(savings)} FCFA dès la réception de ton revenu, avant toute dépense. L’épargne qui reste « s’il reste quelque chose » ne dépasse presque jamais zéro.` });
    }
    return list;
  }, [budget, categories, pool, prevMap, prevTotal, salary, savings, savingsRate, topCategory, topShare, total, needsPct, wantsPct, wantsAmt]);

  const toneStyle = { alert: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300", tip: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300", good: "bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]" } as const;
  const card = "mb-4 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#17232E] sm:p-5";
  const h2 = "text-base font-extrabold text-[#0B2239] dark:text-white";
  const sub = "mt-0.5 text-xs text-slate-500 dark:text-slate-400";

  const rule = [
    { label: "Besoins", hint: "loyer, nourriture, transport…", value: needsPct, target: 50, color: "#53A4D8" },
    { label: "Envies et autres", hint: "loisirs, sorties, divers", value: wantsPct, target: 30, color: "#F0B34D" },
    { label: "Épargne", hint: "ce qu’il te reste", value: Math.max(0, savingsRate), target: 20, color: "#30A77B" },
  ];

  return <main className="min-h-screen bg-[#F5F7F6] px-5 pb-8 pt-7 dark:bg-[#0F0F0F]">
    <div className="mx-auto max-w-3xl">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div><h1 className="text-[26px] font-extrabold tracking-tight text-[#0B2239] dark:text-white">Ton argent</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Analyse détaillée de tes dépenses</p></div>
        <div className="flex shrink-0 items-center gap-2">
          <MonthPicker value={selectedPeriod} onChange={(value) => void selectPeriod(value)} availablePeriods={budgetPeriods} popupAlign="right" />
        </div>
      </header>

      {error && <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</div>}
      {loading ? <div className="grid min-h-56 place-items-center"><div className="size-9 animate-spin rounded-full border-4 border-[#006747]/20 border-t-[#006747]" /></div> : !budget ? <section className="rounded-[24px] border border-emerald-950/10 bg-white p-6 text-center shadow-sm dark:border-white/10 dark:bg-[#17232E]"><span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-[#006747] dark:bg-emerald-950/40 dark:text-[#3DDC97]"><Wallet size={23} /></span><h2 className="text-lg font-extrabold text-[#0B2239] dark:text-white">Aucun budget pour {monthLabel}</h2><p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">Crée un budget mensuel pour voir sa répartition et recevoir une analyse personnalisée.</p><Link href="/dashboard/budget" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#006747] px-5 py-2.5 text-sm font-bold text-white">Créer un budget <ArrowRight size={16} /></Link></section> : <>

        <section className={card}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dépenses totales</p>
              <p className="mt-1 text-[30px] font-extrabold leading-none tracking-tight text-[#0B2239] dark:text-white">{formatAmount(total)} <span className="text-xs font-bold text-slate-400">FCFA</span></p>
            </div>
            {deltaPct !== null && <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold" style={{ background: deltaPct >= 0 ? "#E1F4EC" : "#FDECEC", color: deltaPct >= 0 ? RISE : FALL }}>
              {deltaPct >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{deltaPct > 0 ? "+" : deltaPct < 0 ? "−" : ""}{Math.abs(deltaPct).toFixed(1).replace(".", ",")} % <span className="font-semibold opacity-80">vs {prevMonthLabel}</span>
            </span>}
          </div>

          {categories.length ? <div className="mt-5 grid min-w-0 grid-cols-1 items-center gap-5 sm:grid-cols-[140px_minmax(0,1fr)]">
            <Donut items={donutItems} total={total} month={MONTHS[selMonth - 1]} year={selYear} />
            <ul className="grid min-w-0 gap-2.5">{donutItems.map((item) => <li key={item.name} className="grid min-w-0 grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
              <span className="min-w-0"><span className="block break-words text-xs font-bold text-[#0B2239] dark:text-white">{item.name}</span><span className="block text-[10px] font-semibold text-slate-400">{formatAmount(item.amount)} FCFA</span></span>
              <strong className="whitespace-nowrap text-right text-xs font-extrabold text-[#0B2239] dark:text-white">{total ? Math.round(item.amount / total * 100) : 0} %</strong>
            </li>)}</ul>
          </div> : <p className="py-8 text-center text-sm text-slate-500">Aucune dépense planifiée pour ce budget.</p>}

          {categories.length > 0 && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600 dark:bg-white/5 dark:text-slate-300">Tes 3 plus gros postes représentent <strong>{top3Share} %</strong> de tes dépenses. Plus ce chiffre est élevé, plus c’est là qu’il faut chercher des économies.</p>}
        </section>

        {goodNews && <section className="relative mb-4 overflow-hidden rounded-[22px] bg-gradient-to-br from-[#5B43AE] to-[#7B61D1] p-4 text-white shadow-sm">
          <div className="relative z-10 max-w-[62%]">
            <p className="flex items-center gap-1.5 text-sm font-extrabold"><Sparkles size={15} />Bonne nouvelle !</p>
            <p className="mt-1 text-xs font-medium leading-5 text-white/85">{goodNews}</p>
          </div>
          <svg viewBox="0 0 120 64" className="absolute bottom-0 right-3 h-16 w-32" aria-hidden="true">
            {[10, 16, 22, 30, 38, 48, 58].map((h, i) => <rect key={i} x={i * 17 + 2} y={64 - h} width="10" rx="3" height={h} fill="#fff" fillOpacity={0.25 + i * 0.1} />)}
          </svg>
        </section>}

        <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <article className="rounded-[21px] bg-[#E4EEF9] p-4 dark:bg-[#172B3E]"><span className="mb-3 grid size-9 place-items-center rounded-full bg-[#18558B] text-white dark:bg-[#3A8AD1]"><Wallet size={18} /></span><p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Revenu prévu</p><p className="mt-1 truncate text-base font-extrabold text-[#18558B] dark:text-[#8DBFEA]">{formatAmount(salary)} <span className="text-[10px]">FCFA</span></p></article>
          <article className="rounded-[21px] bg-[#F3EDFB] p-4 dark:bg-[#251C3A]"><span className="mb-3 grid size-9 place-items-center rounded-full bg-[#7B61D1] text-white"><ChartNoAxesColumnIncreasing size={18} /></span><p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Dépenses · {expenseRate}%</p><p className="mt-1 truncate text-base font-extrabold text-[#5B43AE] dark:text-[#B9A8F0]">{formatAmount(total)} <span className="text-[10px]">FCFA</span></p>{expenseExcess > 0 && <p className="mt-1 text-[10px] font-bold leading-4 text-red-600 dark:text-red-300">Dépassement : {formatAmount(expenseExcess)} FCFA</p>}</article>
          <article className="rounded-[21px] bg-[#E1F4EC] p-4 dark:bg-[#14302A]"><span className="mb-3 grid size-9 place-items-center rounded-full bg-[#006747] text-white dark:bg-[#3DDC97] dark:text-[#072A20]"><PiggyBank size={19} /></span><p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Épargne · {savingsRate}%</p><p className={`mt-1 truncate text-base font-extrabold ${savings >= 0 ? "text-[#006747] dark:text-[#3DDC97]" : "text-red-600 dark:text-red-300"}`}>{formatAmount(savings)} <span className="text-[10px]">FCFA</span></p></article>
          <article className="rounded-[21px] bg-[#FDF3E1] p-4 dark:bg-[#332713]"><span className="mb-3 grid size-9 place-items-center rounded-full bg-[#F0B34D] text-white"><Lightbulb size={18} /></span><p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Par jour</p><p className="mt-1 truncate text-base font-extrabold text-[#9A6410] dark:text-[#F4CE8A]">{formatAmount(perDay)} <span className="text-[10px]">FCFA</span></p></article>
        </section>

        <section className={card}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div><h2 className={h2}>Évolution de tes dépenses</h2><p className={sub}>Vert = dépenses en hausse, rouge = en baisse, par rapport au mois d’avant</p></div>
          </div>
          {history.length > 1 ? <TradingChart key={selectedPeriod} history={history} /> : <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Il faut au moins deux budgets mensuels pour afficher une évolution.</p>}
        </section>

        <section className={card}>
          <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className={h2}>Règle 50 / 30 / 20</h2><p className={sub}>Ton budget comparé à la répartition idéale (estimation)</p></div>
            <div className="text-right"><p className="text-lg font-extrabold leading-none" style={{ color: scoreColor }}>{score}<span className="text-[10px] text-slate-400">/100</span></p><p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{verdict}</p></div></div>
          <div className="grid gap-4">{rule.map((r) => <div key={r.label}>
            <div className="mb-1 flex items-baseline justify-between text-xs"><span className="font-bold text-[#0B2239] dark:text-white">{r.label} <span className="font-medium text-slate-400">· {r.hint}</span></span><span className="font-extrabold" style={{ color: r.label === "Épargne" ? (r.value >= r.target ? DOWN : UP) : (r.value <= r.target ? DOWN : UP) }}>{r.value} % <span className="font-semibold text-slate-400">/ {r.target} %</span></span></div>
            <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full" style={{ width: `${clamp(r.value, 0, 100)}%`, background: r.color }} /><span className="absolute -top-1 w-0.5 bg-[#0B2239] dark:bg-white" style={{ left: `${r.target}%`, height: 18 }} /></div>
          </div>)}</div>
        </section>

        <section className={card}>
          <div className="mb-3"><h2 className={h2}>Simulateur d’économies</h2><p className={sub}>Et si tu réduisais tes dépenses {flexible.length ? "non essentielles" : ""} de…</p></div>
          <div className="flex items-center gap-3"><input type="range" min={0} max={30} step={5} value={reduction} onChange={(e) => setReduction(Number(e.target.value))} className="w-full accent-[#006747]" aria-label="Pourcentage de réduction" /><strong className="w-12 text-right text-sm font-extrabold text-[#006747] dark:text-[#3DDC97]">{reduction} %</strong></div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40"><p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Par mois</p><p className="text-sm font-extrabold text-[#006747] dark:text-[#3DDC97]">+{formatAmount(monthlySaved)}</p></div>
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40"><p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Par an</p><p className="text-sm font-extrabold text-[#006747] dark:text-[#3DDC97]">+{formatAmount(monthlySaved * 12)}</p></div>
            <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40"><p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Nouvelle épargne</p><p className="text-sm font-extrabold text-[#006747] dark:text-[#3DDC97]">{newSavingsRate} %</p></div>
          </div>
          <ul className="mt-4 grid gap-1.5">{pool.slice(0, 4).map((c) => <li key={c.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-white/5"><span className="font-semibold text-slate-600 dark:text-slate-300">Réduire « {c.name} » de {reduction} %</span><strong className="text-[#006747] dark:text-[#3DDC97]">+{formatAmount(c.amount * reduction / 100)} FCFA / mois</strong></li>)}</ul>
        </section>

        <section className={card}>
          <div className="mb-3 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-[#006747] text-white"><Lightbulb size={18} /></span><div><h2 className={h2}>Les conseils de ton économe</h2><p className={sub}>Ce que je ferais à ta place, selon ton budget de {monthLabel}</p></div></div>
          <ul className="grid gap-3">{advice.map((a) => <li key={a.title} className="flex gap-3 rounded-2xl border border-slate-100 p-3 dark:border-white/10"><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${toneStyle[a.tone]}`}>{a.tone === "good" ? <CircleCheck size={17} /> : a.tone === "alert" ? <TriangleAlert size={17} /> : <Lightbulb size={17} />}</span><div><p className="text-sm font-extrabold text-[#0B2239] dark:text-white">{a.title}</p><p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-300">{a.text}</p></div></li>)}</ul>
          <Link href="/dashboard/budget" className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#006747] dark:!text-white">Ajuster mon budget <ArrowRight size={14} /></Link>
        </section>

        <Link href={`/dashboard/advice/${budget.id}`} className="mb-4 flex items-center gap-3 rounded-[22px] border border-[#CFE9D9] bg-gradient-to-br from-white to-[#F1F8F3] p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-[#25513D] dark:from-[#151D19] dark:to-[#14271D]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px] bg-[#08704F] text-white dark:bg-[#164C36]"><Brain size={21} /></span>
          <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#16805E] dark:text-[#73D6AA]"><Sparkles size={12} />Coach AniBudget · Analyse IA</span><span className="mt-1 block text-[13px] font-extrabold text-[#0B2239] dark:text-white">Comprendre et améliorer ton budget</span><span className="mt-0.5 block text-[11px] font-medium text-slate-500 dark:text-slate-300">Diagnostic, graphiques et plan d’action détaillé</span></span>
          <ArrowRight size={18} className="shrink-0 text-[#08704F] dark:text-[#73D6AA]" />
        </Link>
      </>}
    </div>
  </main>;
}
