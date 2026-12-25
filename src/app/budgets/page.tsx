import Link from "next/link";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { budgets, budgetItems, expenseCategories } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { saveBudget } from "@/app/actions";
import { PageHeading } from "@/components/app-shell";

const monthNames = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const formatAmount = (value: number) => Math.round(value).toLocaleString("fr-FR");

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const session = await requireUser();
  const params = await searchParams;
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const [budget] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.userId, session.user.id), eq(budgets.month, month), eq(budgets.year, year)))
    .limit(1);
  const categories = await db
    .select({ id: expenseCategories.id, name: expenseCategories.name, icon: expenseCategories.icon, color: expenseCategories.color })
    .from(expenseCategories)
    .where(and(eq(expenseCategories.isActive, true), or(isNull(expenseCategories.userId), eq(expenseCategories.userId, session.user.id))))
    .orderBy(expenseCategories.id);
  const savedItems = budget ? await db.select().from(budgetItems).where(eq(budgetItems.budgetId, budget.id)) : [];
  const itemByCategory = new Map(savedItems.map((item) => [item.categoryId, item.amount]));
  const rows = categories.map((category, index) => ({ ...category, amount: itemByCategory.get(category.id) ?? 0, tone: ["#176b53", "#efaa42", "#6d8ce8", "#9c77ca", "#df7e67", "#28a18a"][index % 6] }));
  const salary = Number(budget?.monthlySalary ?? 0);
  const totalExpenses = rows.reduce((total, item) => total + item.amount, 0);
  const savings = salary - totalExpenses;

  return <>
    <PageHeading eyebrow="MON BUDGET" title="Donne un cap à ton mois." description="Prévois tes dépenses, garde une marge pour demain et ajuste quand tu en as besoin." />
    {params.error && <div className="form-alert">Vérifie le mois, le salaire et les montants saisis, puis réessaie.</div>}
    {params.saved && <div className="form-success">Ton budget de {monthNames[month - 1]} a bien été enregistré.</div>}
    <div className="budget-overview-grid">
      <section className="panel budget-month-card"><div className="budget-month-top"><div><div className="eyebrow">TON BUDGET ACTUEL</div><h2>{monthNames[month - 1]} <span>{year}</span></h2></div><span className="status-chip">{budget?.status === "closed" ? "Clôturé" : budget ? "Actif" : "À créer"}</span></div><div className="budget-total"><span>Revenu mensuel</span><strong>{formatAmount(salary)} <small>FCFA</small></strong></div><div className="budget-meter-label"><span>{formatAmount(totalExpenses)} FCFA prévus</span><strong>{salary ? Math.round((totalExpenses / salary) * 100) : 0} % utilisé</strong></div><div className="budget-meter"><i style={{ width: `${Math.min(100, salary ? (totalExpenses / salary) * 100 : 0)}%` }} /></div><div className="budget-remaining"><span><i>✳</i> {savings >= 0 ? "Épargne disponible" : "Dépassement prévu"}</span><strong>{formatAmount(Math.abs(savings))} FCFA</strong></div></section>
      <aside className="budget-side-note"><span className="note-icon">✦</span><div className="eyebrow">UN BUDGET, C’EST PERSONNEL</div><h3>Tu gardes la main.</h3><p>Les montants sont des prévisions. Modifie-les à tout moment pour qu’ils correspondent à ton vrai quotidien.</p><Link href="/projects">Relier à mes projets <b>→</b></Link></aside>
    </div>
    <section className="panel budget-detail-panel"><div className="panel-heading"><div><div className="eyebrow">RÉPARTITION MENSUELLE</div><h2>Prévisions par catégorie</h2></div><span className="quiet-select">{monthNames[month - 1]} {year}</span></div><div className="budget-table"><div className="budget-table-head"><span>CATÉGORIE</span><span>PART DU REVENU</span><span>MONTANT PRÉVU</span><span>DU SALAIRE</span></div>{rows.map((row) => { const percent = salary ? (row.amount / salary) * 100 : 0; return <div className="budget-table-row" key={row.id}><span className="budget-cat"><i style={{ background: `${row.color ?? row.tone}17`, color: row.color ?? row.tone }}>{row.icon ?? "•"}</i><strong>{row.name}</strong></span><span className="budget-table-bar"><i style={{ width: `${Math.min(100, percent)}%`, background: row.color ?? row.tone }} /></span><strong>{formatAmount(row.amount)} <small>FCFA</small></strong><span className="budget-percent">{percent.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</span></div>; })}<div className="budget-table-total"><strong>Total prévu</strong><span>{salary ? Math.round((totalExpenses / salary) * 100) : 0} % du revenu</span><strong>{formatAmount(totalExpenses)} <small>FCFA</small></strong><span>{formatAmount(Math.max(0, savings))} FCFA restants</span></div></div><div className="budget-panel-foot"><span><i className="footer-check">✓</i> Tes données sont enregistrées dans ton compte</span><Link href="/history">Consulter l’historique <b>→</b></Link></div></section>
    <section className="panel budget-editor"><div className="panel-heading"><div><div className="eyebrow">{budget ? "AJUSTER TES PRÉVISIONS" : "COMMENCER ICI"}</div><h2>{budget ? "Modifier mon budget" : "Créer mon budget du mois"}</h2></div></div><form action={saveBudget} className="budget-form"><input type="hidden" name="month" value={month} /><input type="hidden" name="year" value={year} /><label className="salary-field">Salaire mensuel<input name="salary" type="number" min="0" step="1" defaultValue={budget?.monthlySalary ?? ""} placeholder="Ex. 500000" required /></label><div className="budget-editor-items">{rows.map((row) => <label key={row.id}><span><i style={{ color: row.color ?? row.tone }}>{row.icon ?? "•"}</i>{row.name}</span><div><input name={`category_${row.id}`} type="number" min="0" step="1" defaultValue={itemByCategory.get(row.id) ?? 0} placeholder="0" /><small>FCFA</small></div></label>)}</div><div className="budget-form-footer"><span>Les montants sont saisis en FCFA. Tu peux laisser une catégorie à zéro.</span><button type="submit" className="button"><span>{budget ? "Enregistrer les changements" : "Enregistrer mon budget"}</span><b>→</b></button></div></form></section>
  </>;
}
