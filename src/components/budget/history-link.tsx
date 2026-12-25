import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { ui } from "@/lib/home-styles";

export function HistoryLink() {
  return (
    <Link href="/dashboard/budget-history" className={`mt-2 flex items-center rounded-[22px] border p-3.5 ${ui.gridSolid} ${ui.border}`}>
      <span className={`mr-3 flex h-[42px] w-[42px] items-center justify-center rounded-full ${ui.accentSoft} ${ui.accentText}`}>
        <Clock size={22} />
      </span>
      <span className="flex-1">
        <span className={`block text-[14.5px] font-extrabold ${ui.text}`}>Historique des budgets</span>
        <span className={`block text-xs font-semibold ${ui.body}`}>Retrouve tous tes mois précédents</span>
      </span>
      <ChevronRight size={18} className={ui.body} />
    </Link>
  );
}