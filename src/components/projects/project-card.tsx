import Link from "next/link";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import { formatAmount } from "@/lib/home-utils";
import { formatDate, type Project } from "@/lib/projects";
import { ui } from "@/lib/home-styles";

function projectStyle(name: string) {
  if (/voyage|dubai|séjour|vacance/i.test(name)) return { Icon: Target, color: "bg-[#E8F0FF] text-[#5079D9] dark:bg-[#1E2B48] dark:text-[#A9BFFF]" };
  if (/studio|photo|créatif|camera/i.test(name)) return { Icon: Target, color: "bg-[#F9EAF8] text-[#B45AA8] dark:bg-[#3A2338] dark:text-[#E6A6DC]" };
  if (/voiture|auto|véhicule|moto/i.test(name)) return { Icon: Target, color: "bg-[#E8F1F6] text-[#4D829C] dark:bg-[#1E3039] dark:text-[#A3D0E2]" };
  if (/mac|ordinateur|pc|laptop/i.test(name)) return { Icon: Target, color: "bg-[#EEE9FF] text-[#7954CD] dark:bg-[#2D2445] dark:text-[#C0A9FF]" };
  return { Icon: Target, color: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300" };
}

export function ProjectCard({ project }: { project: Project; capacity?: number | null }) {
  const { Icon, color } = projectStyle(project.name);
  const progress = Math.max(0, Math.min(project.progress_percent, 100));
  const status = project.status === "completed" ? "Atteint" : project.status === "cancelled" ? "Archivé" : null;

  return (
    <Link href={`/dashboard/projects/${project.id}`} className={`mb-3 block rounded-[21px] border p-3.5 transition hover:-translate-y-0.5 hover:shadow-md ${ui.gridSolid} ${ui.border}`}>
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-[13px] ${color}`}><Icon size={19} /></span>
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[13px] font-extrabold ${ui.text}`}>{project.name}</p>
          <p className={`mt-0.5 truncate text-[10.5px] font-medium ${ui.body}`}>{formatAmount(project.saved_amount)} / {formatAmount(project.target_amount)} FCFA</p>
        </div>
        <span className="shrink-0 text-[12px] font-extrabold text-[#6D48E8] dark:text-[#BBA8FF]">{status ?? `${Math.round(progress)} %`}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEEAF8] dark:bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-[#6540E8] to-[#9274F4] transition-[width]" style={{ width: `${progress}%` }} />
      </div>
      <div className={`mt-2 flex items-center justify-between gap-2 text-[10px] font-semibold ${ui.muted}`}>
        <span>{formatAmount(project.target_amount)} FCFA à atteindre</span>
        {project.target_date && <span>Avant le {formatDate(project.target_date)}</span>}
      </div>
    </Link>
  );
}
