import Link from "next/link";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { PageHeading } from "@/components/app-shell";

const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const amount = (value: number) => Math.round(value).toLocaleString("fr-FR");

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const session = await requireUser();
  const params = await searchParams;
  const selectedYear = Number(params.year) || new Date().getFullYear();
  const entries = await db.select().from(budgets).where(eq(budgets.userId, session.user.id))
    .orderBy(desc(budgets.year), desc(budgets.month));
  const itemSums = entries.length ? await db.select({
    budgetId: budgetItems.budgetId,
    total: sql<number>`coalesce(sum(${budgetItems.amount}), 0)`.mapWith(Number),
  }).from(budgetItems).where(inArray(budgetItems.budgetId, entries.map((entry) => entry.id))).groupBy(budgetItems.budgetId) : [];
  const totals = new Map(itemSums.map((item) => [item.budgetId, item.total]));
  const rows = entries.filter((entry) => entry.year === selectedYear);
  const allSavings = entries.reduce((sum, entry) => sum + Number(entry.monthlySalary) - (totals.get(entry.id) ?? 0), 0);
  const average = entries.length ? allSavings / entries.length : 0;

  return <>
    <PageHeading eyebrow="MON PARCOURS" title="Un mois après l’autre." description="Retrouve tes budgets précédents et vois le chemin déjà parcouru." />
    <section className="history-summary-grid"><article className="panel history-summary"><span className="history-icon">▤</span><span className="history-label">Budgets suivis</span><strong>{entries.length} <small>{entries.length > 1 ? "mois" : "mois"}</small></strong><span>Depuis le premier budget créé</span></article><article className="panel history-summary"><span className="history-icon green-history">✳</span><span className="history-label">Épargne nette cumulée</span><strong>{amount(allSavings)} <small>FCFA</small></strong><span>Revenus moins dépenses prévues</span></article><article className="panel history-summary"><span className="history-icon blue-history">↗</span><span className="history-label">Épargne moyenne</span><strong>{amount(average)} <small>FCFA</small></strong><span>Par budget enregistré</span></article></section>
    <section className="panel history-panel"><div className="panel-heading"><div><div className="eyebrow">TES BUDGETS</div><h2>Historique mensuel</h2></div><div className="year-filter">{[...new Set(entries.map((entry) => entry.year))].sort((a, b) => b - a).map((year) => <Link className={year === selectedYear ? "year-active" : ""} key={year} href={`/history?year=${year}`}>{year}</Link>)}{entries.length === 0 && <span>{selectedYear}</span>}</div></div>{rows.length ? <div className="history-table"><div className="history-head"><span>PÉRIODE</span><span>REVENU</span><span>DÉPENSES PRÉVUES</span><span>ÉPARGNE</span><span>STATUT</span></div>{rows.map((entry) => { const spent = totals.get(entry.id) ?? 0; const savings = Number(entry.monthlySalary) - spent; const isCurrent = entry.month === new Date().getMonth() + 1 && entry.year === new Date().getFullYear(); return <div className="history-row" key={entry.id}><div className="history-month"><span className="month-square">{months[entry.month - 1]?.slice(0, 1)}</span><span><strong>{months[entry.month - 1]} {entry.year}</strong><small>{isCurrent ? "Budget du mois" : "Budget mensuel"}</small></span></div><span>{amount(Number(entry.monthlySalary))} <small>FCFA</small></span><span>{amount(spent)} <small>FCFA</small></span><strong className={savings >= 0 ? "history-saved" : "history-negative"}>{amount(savings)} <small>FCFA</small></strong><span className={`history-state${entry.status === "active" ? " state-current" : ""}`}><i />{entry.status === "closed" ? "Clôturé" : entry.status === "draft" ? "Brouillon" : "Actif"}</span></div>; })}</div> : <div className="history-empty"><span>◷</span><strong>Aucun budget pour {selectedYear}.</strong><p>Crée ton budget du mois pour commencer ton historique.</p><Link className="text-link" href="/budgets">Créer mon budget →</Link></div>}<div className="history-foot"><span>Les budgets sont classés du plus récent au plus ancien.</span><span>{rows.length} budget{rows.length > 1 ? "s" : ""}</span></div></section>
    <div className="history-note"><span>✦</span><p><strong>Chaque mois compte.</strong> Les petits progrès s’additionnent au fil du temps.</p></div>
  </>;
}
