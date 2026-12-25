"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Check, CloudOff, Loader2, PiggyBank, RefreshCw, Save, Trash2, Trophy } from "lucide-react";
import { api } from "@/lib/api";
import { formatAmount } from "@/lib/home-utils";
import { PERIOD_PER, PERIOD_UNIT, formatDate, todayISO, type Checkin, type Project } from "@/lib/projects";
import { btn, tone, ui } from "@/lib/home-styles";
import { PageHeader, PageShell } from "@/components/ui/page-shell";
import { Spinner } from "@/components/ui/spinner";
import { Dialog } from "@/components/ui/dialog";
import { ProgressRing } from "@/components/projects/progress-ring";

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [from, setFrom] = useState<string | null>(null);

  useEffect(() => {
    setFrom(new URLSearchParams(window.location.search).get("from"));
  }, []);

  const load = useCallback(async () => {
    setError(false);
    try {
      const res = await api<any>(`/projects/${id}`);
      if (!res.ok) throw new Error("Objectif introuvable");
      setProject(res.data.project);
    } catch (e) {
      console.log("Erreur chargement objectif:", e);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const toggle = async (c: Checkin) => {
    if (!project || togglingId !== null) return;
    setTogglingId(c.id);
    try {
      const res = await api<any>(`/projects/${project.id}/checkins/${c.id}/toggle`, { method: "PATCH" });
      if (!res.ok) return alert(res.data.message ?? "Impossible de modifier cette période.");
      setProject(res.data.project);
    } catch {
      alert("Impossible de joindre le serveur.");
    } finally {
      setTogglingId(null);
    }
  };

  const remove = async () => {
    if (!project) return;
    try {
      const res = await api(`/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      router.push("/dashboard/projects");
    } catch {
      setConfirmDelete(false);
      alert("Impossible de supprimer cet objectif.");
    }
  };

  if (loading) return <Spinner />;

  if (error || !project) {
    return (
      <div className={`flex min-h-screen items-center justify-center p-6 ${ui.pageBg}`}>
        <div className={`flex w-full max-w-md flex-col items-center rounded-[28px] p-[26px] text-center ${ui.cardSolid}`}>
          <CloudOff size={44} className={ui.accentText} />
          <h1 className={`mb-1.5 mt-3.5 text-lg font-extrabold ${ui.text}`}>Objectif introuvable</h1>
          <p className={`mb-[18px] text-sm font-semibold ${ui.body}`}>Impossible de charger cet objectif pour le moment.</p>
          <button className={`${btn.base} ${btn.primary} !w-auto px-6 !py-3`} onClick={() => { setLoading(true); load(); }}>
            <RefreshCw size={18} /> Réessayer
          </button>
          <Link href="/dashboard/projects" className={`mt-3.5 text-sm font-extrabold ${ui.accentText}`}>Retour</Link>
        </div>
      </div>
    );
  }

  // ───────── Valeurs calculées ─────────
  const checkins = project.checkins ?? [];
  const today = todayISO();
  const isOverdue = (c: Checkin) => !c.is_done && !!c.due_date && c.due_date < today;
  const current = checkins.find((c) => !c.is_done && !isOverdue(c));
  const overdue = checkins.filter(isOverdue);
  const catchUp = overdue.length * project.amount_per_period;
  const completed = project.status === "completed";

  const stats = [
    { label: "Épargné", value: project.saved_amount },
    { label: "Reste", value: project.remaining_amount },
    { label: `Par ${PERIOD_UNIT[project.period_type]}`, value: project.amount_per_period },
  ];

  // Bandeau d'orientation
  const banner = completed
    ? { t: tone.ok, Icon: Trophy, text: `Objectif atteint ! Tu as épargné ${formatAmount(project.target_amount)} FCFA pour « ${project.name} ».` }
    : overdue.length > 0
    ? { t: tone.warn, Icon: AlertTriangle, text: `${overdue.length} ${overdue.length > 1 ? "périodes en retard" : "période en retard"} : rattrape ${formatAmount(catchUp)} FCFA pour revenir à jour.` }
    : current
    ? { t: tone.info, Icon: PiggyBank, text: `Prochaine étape : mets ${formatAmount(project.amount_per_period)} FCFA de côté avant le ${formatDate(current.due_date)}.` }
    : null;

  return (
    <PageShell
      header={
        <PageHeader
          title={project.name}
          backHref={from === "new" ? undefined : from === "list" ? "/dashboard/projects" : "/dashboard/projects?start=1"}
          subtitle={`Objectif ${formatAmount(project.target_amount)} FCFA · avant le ${formatDate(project.target_date)}`}
        />
      }
    >
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <h2 className={`mb-2 text-xl font-extrabold ${ui.text}`}>Supprimer cet objectif ?</h2>
        <p className={`mb-5 text-sm font-semibold leading-5 ${ui.body}`}>
          Toutes les périodes cochées seront perdues. Cette action est définitive.
        </p>
        <div className="flex gap-3">
          <button className={`${btn.base} ${btn.secondary}`} onClick={() => setConfirmDelete(false)}>Annuler</button>
          <button className={`${btn.base} ${btn.danger}`} onClick={remove}>Supprimer</button>
        </div>
      </Dialog>

      {/* Progression */}
      <section className={`mb-3.5 flex flex-col items-center rounded-[28px] p-[18px] ${ui.cardSolid} ${ui.shadow}`}>
        <ProgressRing size={170} stroke={16} fraction={project.progress_percent / 100}>
          <span className={`text-[34px] font-extrabold ${ui.text}`}>{Math.round(project.progress_percent)}%</span>
          <span className={`text-[12.5px] font-bold ${ui.body}`}>{project.done_count} / {project.checkins_count} cochées</span>
        </ProgressRing>
        <div className="mt-4 grid w-full grid-cols-3">
          {stats.map((s, i) => (
            <div key={s.label} className={`px-2 text-center ${i > 0 ? `border-l ${ui.border}` : ""}`}>
              <p className={`mb-0.5 text-xs font-semibold ${ui.body}`}>{s.label}</p>
              <p className={`truncate text-base font-extrabold ${ui.text}`}>{formatAmount(s.value)}</p>
              <p className={`text-[11.5px] font-bold ${ui.body}`}>FCFA</p>
            </div>
          ))}
        </div>
      </section>

      {banner && (
        <div className={`mb-3.5 flex items-center gap-3 rounded-[20px] border-[1.5px] p-3.5 ${banner.t.soft} ${banner.t.border}`}>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${banner.t.solid} ${banner.t.onSolid}`}>
            <banner.Icon size={22} />
          </span>
          <p className={`flex-1 text-[13.5px] font-bold leading-[19px] ${banner.t.text}`}>{banner.text}</p>
        </div>
      )}

      {/* Cases à cocher */}
      <h2 className={`text-[19px] font-extrabold tracking-tight ${ui.heading}`}>Tes périodes</h2>
      <p className={`mb-3 mt-0.5 text-[13px] ${ui.muted}`}>
        Clique sur une case quand tu as mis {formatAmount(project.amount_per_period)} FCFA {PERIOD_PER[project.period_type]} de côté
      </p>

      <ul>
        {checkins.map((c) => {
          const late = isOverdue(c);
          const isCurrent = current?.id === c.id;
          const busy = togglingId === c.id;
          const card = c.is_done ? `${tone.ok.soft} ${tone.ok.border}`
            : late ? `${tone.warn.soft} ${tone.warn.border}`
            : `${ui.gridSolid} ${isCurrent ? `${ui.accentRing} border-[1.5px]` : ui.border}`;
          const box = c.is_done ? `${tone.ok.solid} ${tone.ok.border} ${tone.ok.onSolid}`
            : late ? `${tone.warn.border} ${tone.warn.fg}` : "border-[#2F4A63] dark:border-[#A9BCCD]";

          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c)}
                disabled={togglingId !== null || project.status === "cancelled"}
                className={`mb-2.5 flex w-full items-center rounded-[20px] border p-3 text-left transition disabled:opacity-70 ${card}`}
              >
                <span className={`mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${box}`}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : c.is_done ? <Check size={20} /> : late ? <AlertTriangle size={16} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[14.5px] font-extrabold ${ui.text}`}>{c.period_label}</span>
                  <span className={`block truncate text-xs font-semibold ${late ? tone.warn.text : ui.body}`}>
                    {c.is_done ? `Fait le ${formatDate(c.checked_at)}`
                      : late ? `En retard · était prévu le ${formatDate(c.due_date)}`
                      : `À faire avant le ${formatDate(c.due_date)}`}
                  </span>
                </span>
                <span className="text-right">
                  <span className={`block text-sm font-extrabold ${ui.text}`}>{formatAmount(project.amount_per_period)}</span>
                  <span className={`block text-[11px] font-bold ${ui.body}`}>FCFA</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <button className={`${btn.base} ${btn.ok} mt-2.5`} onClick={() => router.push("/dashboard/projects")}>
        <Save size={20} /> Enregistrer
      </button>
      <button className={`${btn.base} ${btn.outlineDanger} mt-2.5 !py-3.5`} onClick={() => setConfirmDelete(true)}>
        <Trash2 size={20} /> Supprimer cet objectif
      </button>
    </PageShell>
  );
}
