import { GoalTarget as Target } from "@/components/ui/goal-target";

export const formatAmount = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export type Checkin = { id: number; period_index: number; period_label: string; is_done: boolean };
export type Project = {
  id: number;
  name: string;
  target_amount: string | number;
  target_date?: string | null;
  duration_months?: number | null;
  period_type?: "weekly" | "monthly" | "yearly";
  status?: string;
  created_at?: string | null;
  checkins?: Checkin[];
};
export type Goal = {
  id: number; name: string; target: number; saved: number; pct: number;
  done: number; steps: number; monthsLeft: number; perStep: number;
  Icon: typeof Target; tint: string; iconBg: string;
};

export function iconFor(name: string): Pick<Goal, "Icon" | "tint" | "iconBg"> {
  if (/voyage|vacances|avion|dubai|duba[iï]|mac|ordinateur|laptop|pc/i.test(name)) return { Icon: Target, tint: "text-[#18558B] dark:text-[#8DBFEA]", iconBg: "bg-[#E4EEF9] dark:bg-[#172B3E]" };
  if (/voiture|auto|moto|v[ée]hicule/i.test(name)) return { Icon: Target, tint: "text-[#7B61D1] dark:text-[#B9A8F0]", iconBg: "bg-[#F3EDFB] dark:bg-[#251C3A]" };
  if (/studio|cam[ée]ra|photo/i.test(name)) return { Icon: Target, tint: "text-[#B4467A] dark:text-[#F2A7C9]", iconBg: "bg-[#FCE9F2] dark:bg-[#3A1D2B]" };
  if (/maison|terrain|appartement|logement/i.test(name)) return { Icon: Target, tint: "text-[#9A6410] dark:text-[#F4CE8A]", iconBg: "bg-[#FDF3E1] dark:bg-[#332713]" };
  return { Icon: Target, tint: "text-[#006747] dark:text-[#3DDC97]", iconBg: "bg-emerald-50 dark:bg-emerald-950/40" };
}

export function toGoal(p: Project, checkins: Checkin[] = p.checkins ?? []): Goal {
  const target = Number(p.target_amount) || 0;
  const steps = checkins.length;
  const done = checkins.filter((c) => c.is_done).length;
  const pct = steps ? Math.round(done / steps * 100) : 0;
  const remaining = steps - done;
  const monthsLeft = steps ? (p.period_type === "weekly" ? Math.ceil(remaining / 4) : remaining) : p.duration_months ?? 0;
  return { id: p.id, name: p.name, target, saved: target * pct / 100, pct, done, steps, monthsLeft, perStep: steps ? target / steps : 0, ...iconFor(p.name) };
}

export function Ring({ pct, size = 92 }: { pct: number; size?: number }) {
  const stroke = 9, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
    <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="#fff" strokeOpacity=".22" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="#fff" strokeLinecap="round" strokeDasharray={`${c * clamp(pct, 0, 100) / 100} ${c}`} />
    </svg>
    <span className="text-lg font-extrabold text-white">{pct}%</span>
  </div>;
}
