import Link from "next/link";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { projectCheckins, projects } from "@/db/schema";
import { createProject } from "@/app/actions";
import { requireUser } from "@/lib/session";
import { PageHeading } from "@/components/app-shell";

const formatAmount = (value: number) => Math.round(value).toLocaleString("fr-FR");
const periodName: Record<string, string> = { weekly: "semaine", monthly: "mois", yearly: "an" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string; deleted?: string }> }) {
  const session = await requireUser();
  const params = await searchParams;
  const projectRows = await db.select({
    id: projects.id,
    name: projects.name,
    targetAmount: projects.targetAmount,
    targetDate: projects.targetDate,
    periodType: projects.periodType,
    totalPeriods: projects.totalPeriods,
    status: projects.status,
    checkinsCount: sql<number>`count(${projectCheckins.id})`.mapWith(Number),
    doneCount: sql<number>`count(*) filter (where ${projectCheckins.isDone} = true)`.mapWith(Number),
  }).from(projects).leftJoin(projectCheckins, eq(projectCheckins.projectId, projects.id))
    .where(eq(projects.userId, session.user.id)).groupBy(projects.id).orderBy(desc(projects.createdAt));

  const targetTotal = projectRows.reduce((sum, item) => sum + item.targetAmount, 0);
  const savedTotal = projectRows.reduce((sum, item) => sum + Math.min(item.targetAmount, Math.ceil(item.targetAmount / Math.max(1, item.totalPeriods)) * item.doneCount), 0);

  return <>
    <PageHeading eyebrow="MES PROJETS" title="Tes envies prennent forme." description="Chaque période cochée te rapproche de quelque chose qui compte." />
    {params.error && <div className="form-alert">Vérifie le nom, le montant et la date ou la durée du projet.</div>}
    {params.created && <div className="form-success">Ton projet a bien été créé. Tu peux maintenant cocher tes périodes d’épargne.</div>}
    {params.deleted && <div className="form-success">Le projet a été supprimé.</div>}
    <section className="project-summary-banner"><div className="project-summary-copy"><span className="banner-spark"><Target size={20} /></span><div><strong>{projectRows.length ? "Tu avances, à ton rythme." : "Le premier pas, c’est de choisir ton objectif."}</strong><span>{projectRows.length} projet{projectRows.length > 1 ? "s" : ""} en cours <i>·</i> {formatAmount(savedTotal)} FCFA déjà mis de côté</span></div></div><div className="banner-total"><span>OBJECTIFS RESTANTS</span><strong>{formatAmount(Math.max(0, targetTotal - savedTotal))} <small>FCFA</small></strong></div></section>
    {projectRows.length ? <section className="projects-list">{projectRows.map((project, index) => {
      const progress = project.checkinsCount ? Math.round((project.doneCount / project.checkinsCount) * 100) : 0;
      const perPeriod = Math.ceil(project.targetAmount / Math.max(1, project.totalPeriods));
      return <Link href={`/projects/${project.id}`} className="panel project-card" key={project.id}><div className={`project-card-symbol ${["green", "blue", "orange"][index % 3]}`}><Target size={20} /></div><div className="project-main"><div className="project-title-line"><div><span className="project-category">Épargne · par {periodName[project.periodType] ?? "mois"}</span><h2>{project.name}</h2></div><span className="status-chip">{project.status === "completed" ? "Terminé" : project.status === "cancelled" ? "Annulé" : "En cours"}</span></div><div className="project-amount-line"><span><strong>{formatAmount(Math.min(project.targetAmount, perPeriod * project.doneCount))}</strong> FCFA épargnés</span><span>sur <strong>{formatAmount(project.targetAmount)} FCFA</strong></span></div><div className={`project-card-progress ${["green", "blue", "orange"][index % 3]}`}><i style={{ width: `${progress}%` }} /></div><div className="project-card-meta"><span>{progress}% · {project.doneCount}/{project.checkinsCount} périodes</span><span>{project.targetDate ? new Date(`${project.targetDate}T00:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "Sans date cible"}</span></div></div><div className="project-card-aside"><span className="aside-label">TON RYTHME</span><strong>{formatAmount(perPeriod)} FCFA</strong><span>par {periodName[project.periodType] ?? "mois"}</span><span className="project-open-link">Voir le détail <b>→</b></span></div></Link>;
    })}</section> : <section className="panel projects-empty"><span><Target size={24} /></span><h2>Tout grand projet commence par une idée.</h2><p>Crée ton premier objectif et choisis le rythme d’épargne qui te convient.</p><a href="#new-project" className="text-link">Créer mon premier projet ↓</a></section>}
    <section className="project-tip"><span>✳</span><div><strong>Un projet, une étape à la fois.</strong><p>Le montant par période est calculé à partir de l’objectif et de la date choisie. Coche chaque étape au fil de ton épargne.</p></div><span className="tip-star">✦</span></section>
    <section id="new-project" className="panel project-editor"><div className="panel-heading"><div><div className="eyebrow">NOUVEL OBJECTIF</div><h2>Créer un projet d’épargne</h2></div></div><form action={createProject} className="project-form"><label>Nom du projet<input name="name" maxLength={100} placeholder="Ex. Mon voyage à Dakar" required /></label><label>Montant à atteindre<input name="targetAmount" type="number" min="1" max="9999999999" step="1" placeholder="Ex. 600000" required /></label><label>Épargner par<select name="periodType" defaultValue="monthly"><option value="weekly">Semaine</option><option value="monthly">Mois</option><option value="yearly">Année</option></select></label><label>Durée en mois<input name="durationMonths" type="number" min="1" max="120" step="1" defaultValue="12" /></label><label>Date cible (facultative)<input name="targetDate" type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} /></label><div className="project-form-footer"><span>La date cible remplace la durée si les deux sont renseignées.</span><button type="submit" className="button"><span>Créer mon projet</span><b>→</b></button></div></form></section>
  </>;
}
