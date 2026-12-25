import { Bell, ChartNoAxesColumn, Lightbulb, ShieldAlert, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { GoalTarget as Target } from "@/components/ui/goal-target";

export type NotificationType = "bienvenue" | "budget" | "objectif" | "conseil" | "bilan" | "securite";

export type AppNotification = {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

// Icône + couleurs par type (fond doux / icône)
export const NOTIF_META: Record<NotificationType, { Icon: LucideIcon; soft: string; icon: string }> = {
  bienvenue: {
    Icon: Sparkles,
    soft: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    icon: "text-emerald-600 dark:text-emerald-300",
  },
  budget: {
    Icon: Wallet,
    soft: "bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300",
    icon: "text-sky-600 dark:text-sky-300",
  },
  objectif: {
    Icon: Target,
    soft: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
    icon: "text-violet-600 dark:text-violet-300",
  },
  conseil: {
    Icon: Lightbulb,
    soft: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    icon: "text-amber-600 dark:text-amber-300",
  },
  bilan: {
    Icon: ChartNoAxesColumn,
    soft: "bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
    icon: "text-teal-600 dark:text-teal-300",
  },
  securite: {
    Icon: ShieldAlert,
    soft: "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
    icon: "text-red-600 dark:text-red-300",
  },
};

export const notifMeta = (type: string) =>
  NOTIF_META[type as NotificationType] ?? {
    Icon: Bell,
    soft: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    icon: "text-slate-500 dark:text-slate-300",
  };

// « il y a 2 h », « hier », date courte…
export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, now - then);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "hier";
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Regroupe en « Aujourd'hui » / « Hier » / « Plus ancien » (ordre conservé)
export function groupByDay(notifications: AppNotification[]) {
  const today = startOfDay(Date.now());
  const yesterday = today - 86400000;
  const groups: { label: string; items: AppNotification[] }[] = [
    { label: "Aujourd'hui", items: [] },
    { label: "Hier", items: [] },
    { label: "Plus ancien", items: [] },
  ];
  for (const n of notifications) {
    const day = startOfDay(new Date(n.created_at).getTime());
    if (day === today) groups[0].items.push(n);
    else if (day === yesterday) groups[1].items.push(n);
    else groups[2].items.push(n);
  }
  return groups.filter((g) => g.items.length > 0);
}
