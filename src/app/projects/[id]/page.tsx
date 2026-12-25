import Link from "next/link";
import { asc, and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { projectCheckins, projects } from "@/db/schema";
import { deleteProject, toggleProjectCheckin } from "@/app/actions";
import { requireUser } from "@/lib/session";
import { PageHeading } from "@/components/app-shell";

const amount = (value: number) => Math.round(value).toLocaleString("fr-FR");

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireUser();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id)) notFound();
  const [project] = await db.select().from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, session.user.id))).limit(1);
  if (!project) notFound();
  const checkins = await db.select().from(projectCheckins)
    .where(eq(projectCheckins.projectId, project.id)).orderBy(asc(projectCheckins.periodIndex));
  const doneCount = checkins.filter((checkin) => checkin.isDone).length;
  const progress = checkins.length ? Math.round((doneCount / checkins.length) * 100) : 0;
  const perPeriod = Math.ceil(project.targetAmount / Math.max(1, project.totalPeriods));
  const saved = Math.min(project.targetAmount, perPeriod * doneCount);

  return <>
    <div className="detail-back"><Link href="/projects">← Mes projets</Link></div>
    <PageHeading eyebrow="DÉTAIL DU PROJET" title={project.name} description="Coche chaque étape lorsque tu as mis le montant de côté." />
    <section className="project-detail-summary"><div className="detail-target"><span>OBJECTIF D’ÉPARGNE</span><strong>{amount(project.targetAmount)} <small>FCFA</small></strong><div className="project-card-progress"><i style={{ width: `${progress}%` }} /></div><div className="detail-progress-copy"><span>{progress}% accompli</span><span>{amount(saved)} FCFA épargnés</span></div></div><div className="detail-stats"><div><span>À épargner par période</span><strong>{amount(perPeriod)} FCFA</strong></div><div><span>Période choisie</span><strong>{project.periodType === "weekly" ? "Chaque semaine" : project.periodType === "yearly" ? "Chaque année" : "Chaque mois"}</strong></div><div><span>Étapes complétées</span><strong>{doneCount} sur {checkins.length}</strong></div></div></section>
    <section className="panel checkins-panel"><div className="panel-heading"><div><div className="eyebrow">TON PLAN D’ÉPARGNE</div><h2>Les étapes du projet</h2></div><span className="status-chip">{project.status === "completed" ? "Terminé" : project.status === "cancelled" ? "Annulé" : "En cours"}</span></div><p className="checkins-intro">Mets de côté environ <strong>{amount(perPeriod)} FCFA</strong> à chaque période, puis coche l’étape correspondante.</p><div className="checkins-list">{checkins.map((checkin) => {
      const dueDate = checkin.dueDate ? new Date(`${checkin.dueDate}T00:00:00`) : null;
      const overdue = Boolean(dueDate && dueDate < new Date(new Date().setHours(0, 0, 0, 0)) && !checkin.isDone);
      return <div className={`checkin-row${checkin.isDone ? " checkin-done" : ""}`} key={checkin.id}><span className={`checkin-number${checkin.isDone ? " number-done" : ""}`}>{checkin.isDone ? "✓" : String(checkin.periodIndex).padStart(2, "0")}</span><div className="checkin-copy"><strong>{checkin.periodLabel}</strong><span>{dueDate ? `Échéance · ${dueDate.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : "Aucune date cible"}</span></div><span className={`checkin-status${overdue ? " overdue" : ""}`}>{checkin.isDone ? "Épargné" : overdue ? "À rattraper" : "À venir"}</span><form action={toggleProjectCheckin}><input type="hidden" name="projectId" value={project.id} /><input type="hidden" name="checkinId" value={checkin.id} /><button className={`checkin-toggle${checkin.isDone ? " checked" : ""}`} disabled={project.status === "cancelled"} aria-label={checkin.isDone ? "Annuler cette étape" : "Marquer cette étape épargnée"}>{checkin.isDone ? "✓" : ""}</button></form></div>;
    })}</div>{project.status === "completed" && <div className="project-complete-note">✦ Bravo, tu as atteint ton objectif !</div>}</section>
    <section className="delete-project-row"><span>Cette action supprimera le projet et ses étapes d’épargne.</span><form action={deleteProject}><input type="hidden" name="projectId" value={project.id} /><button type="submit">Supprimer le projet</button></form></section>
  </>;
}
